// Shared helpers for the TeachWise serverless functions. Files starting with "_" are not routes on Vercel.
import { createHmac, timingSafeEqual } from 'node:crypto';

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
export const hasDb = () => Boolean(REDIS_URL && REDIS_TOKEN);
export const hasAi = () => Boolean(process.env.ANTHROPIC_API_KEY);
export const mentorLocked = () => Boolean(process.env.MENTOR_PASSCODE);

/** Run one Redis command, e.g. redis(['HGET', key, field]). */
export async function redis(cmd) {
  const r = await fetch(REDIS_URL, { method: 'POST', headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || `redis ${r.status}`);
  return j.result;
}
/** Run several Redis commands in one round trip. */
export async function pipeline(cmds) {
  if (!cmds.length) return [];
  const r = await fetch(REDIS_URL.replace(/\/$/, '') + '/pipeline', { method: 'POST', headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  const j = await r.json();
  if (!r.ok || !Array.isArray(j)) throw new Error(`redis pipeline ${r.status}`);
  return j.map(x => { if (x.error) throw new Error(x.error); return x.result; });
}

export function mentorToken() {
  return createHmac('sha256', process.env.MENTOR_PASSCODE || '').update('teachwise-mentor-v1').digest('hex');
}
export function isMentor(req) {
  if (!mentorLocked()) return true;
  const got = String(req.headers['x-mentor-token'] || '');
  const want = mentorToken();
  return got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}
export function checkPasscode(p) {
  const want = String(process.env.MENTOR_PASSCODE || '');
  const got = String(p || '');
  if (!want) return true;
  const a = createHmac('sha256', 'cmp').update(got).digest(), b = createHmac('sha256', 'cmp').update(want).digest();
  return timingSafeEqual(a, b);
}

export const clientIp = req => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();

/** Fixed-window rate limit kept in Redis (falls back to memory when no database is connected). */
const mem = new Map();
export async function rateLimit(name, req, max, windowSec) {
  const win = Math.floor(Date.now() / 1000 / windowSec);
  const key = `tw:rl:${name}:${clientIp(req)}:${win}`;
  let n;
  if (hasDb()) {
    const [count] = await pipeline([['INCR', key], ['EXPIRE', key, String(windowSec * 2)]]);
    n = Number(count);
  } else {
    n = (mem.get(key) || 0) + 1; mem.set(key, n);
    if (mem.size > 5000) mem.clear();
  }
  return n <= max;
}

export async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 300_000) throw Object.assign(new Error('too large'), { status: 413 }); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
