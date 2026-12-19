// Shared live data for TeachWise, stored in Redis (Upstash via Vercel).
// Every document lives at "<collection>/<id>"; a collection is one Redis hash.
import { hasDb, isMentor, pipeline, rateLimit, readJson, redis, send } from './_lib.js';

const SEG = /^[A-Za-z0-9_.\-:@+~]{1,120}$/;
const STUDENTS = ['aarav', 'priya', 'rohan', 'sita', 'bibek', 'anusha', 'kabir', 'ishita', 'nikhil', 'sanya', 'dev', 'meera'];
const VER = 'tw:ver';
const key = col => `tw:c:${col}`;

function validCol(col) {
  if (typeof col !== 'string') return false;
  const p = col.split('/');
  if (!p.every(s => SEG.test(s))) return false;
  if (p.length === 1) return ['config', 'students', 'audit', 'queries', 'resources', 'notes', 'progress'].includes(p[0]);
  return p.length === 3 && p[0] === 'chats' && STUDENTS.includes(p[1]) && p[2] === 'messages';
}
function splitPath(path) {
  const p = String(path || '').split('/');
  const id = p.pop();
  return [p.join('/'), id];
}
const bad = msg => Object.assign(new Error(msg), { status: 400, code: 'invalid_argument' });
const forbidden = () => Object.assign(new Error('Mentor passcode required'), { status: 403, code: 'not_granted' });

function parseHash(flat) {
  const out = {};
  for (let i = 0; i + 1 < (flat || []).length; i += 2) { try { out[flat[i]] = JSON.parse(flat[i + 1]); } catch { /* skip */ } }
  return out;
}
function encode(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw bad('Body must be an object');
  const s = JSON.stringify(data);
  if (s.length > 32_000) throw bad('Document too large');
  return s;
}

async function trimAudit() {
  const n = Number(await redis(['HLEN', key('audit')]));
  if (n <= 600) return;
  const all = Object.entries(parseHash(await redis(['HGETALL', key('audit')])));
  all.sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0));
  const drop = all.slice(0, n - 500).map(([id]) => id);
  if (drop.length) await redis(['HDEL', key('audit'), ...drop]);
}

export default async function handler(req, res) {
  if (!hasDb()) return send(res, 503, { error: 'No database connected', code: 'no_db' });
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  let body;
  try { body = await readJson(req); } catch (e) { return send(res, e.status || 400, { error: 'Bad request' }); }
  const op = body.op;
  try {
    if (op === 'ver') return send(res, 200, { ver: Number(await redis(['GET', VER])) || 0 });

    if (op === 'read') {
      const cols = (Array.isArray(body.cols) ? body.cols : []).filter(validCol).slice(0, 16);
      const results = await pipeline([['GET', VER], ...cols.map(c => ['HGETALL', key(c)])]);
      const data = {};
      cols.forEach((c, i) => { data[c] = parseHash(results[i + 1]); });
      return send(res, 200, { ver: Number(results[0]) || 0, data });
    }

    // Everything below writes.
    if (!(await rateLimit('write', req, 240, 60))) return send(res, 429, { error: 'Too many changes. Slow down a little.', code: 'resource_exhausted' });
    const mentor = isMentor(req);

    if (op === 'set' || op === 'add') {
      const [col, id] = op === 'set' ? splitPath(body.path) : [body.col, body.id];
      if (!validCol(col) || !SEG.test(String(id || ''))) throw bad('Bad path');
      if ((col === 'config' || col === 'resources') && !mentor) throw forbidden();
      if (col.startsWith('chats/') && body.data?.role === 'teacher' && !mentor) throw forbidden();
      if (col === 'queries' && body.data?.status !== 'open' && !mentor) throw forbidden();
      if (col === 'students' && !STUDENTS.includes(id)) throw bad('Unknown student');
      await pipeline([['HSET', key(col), id, encode(body.data)], ['INCR', VER]]);
      if (col === 'audit' && Math.random() < 0.1) await trimAudit();
      return send(res, 200, { id });
    }

    if (op === 'patch') {
      const { col, id } = body;
      if (!validCol(col) || !SEG.test(String(id || ''))) throw bad('Bad path');
      if (col === 'config' || col === 'resources') { if (!mentor) throw forbidden(); }
      // Students may only mark a teacher's reply as read; replying is the teacher's.
      if (col === 'queries' && !mentor && Object.keys(body.data || {}).some(k => k !== 'seen')) throw forbidden();
      const cur = await redis(['HGET', key(col), id]);
      if (!cur) throw bad('Document does not exist');
      const next = { ...JSON.parse(cur), ...body.data };
      await pipeline([['HSET', key(col), id, encode(next)], ['INCR', VER]]);
      return send(res, 200, { id });
    }

    if (op === 'del') {
      const [col, id] = splitPath(body.path);
      if (!validCol(col)) throw bad('Bad path');
      if (!['notes', 'progress'].includes(col) && !col.startsWith('chats/') && !mentor) throw forbidden();
      await pipeline([['HDEL', key(col), id], ['INCR', VER]]);
      return send(res, 200, {});
    }

    if (op === 'clear') {
      const col = body.col;
      if (!validCol(col)) throw bad('Bad path');
      if (!col.startsWith('chats/') && !mentor) throw forbidden();
      await pipeline([['DEL', key(col)], ['INCR', VER]]);
      return send(res, 200, {});
    }

    return send(res, 400, { error: 'Unknown op', code: 'invalid_argument' });
  } catch (e) {
    if (e.status) return send(res, e.status, { error: e.message, code: e.code });
    console.error(e);
    return send(res, 500, { error: 'Database error', code: 'unavailable' });
  }
}
