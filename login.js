import { checkPasscode, mentorLocked, mentorToken, rateLimit, readJson, send } from './_lib.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!mentorLocked()) return send(res, 200, { token: '' });
  if (!(await rateLimit('login', req, 10, 300))) return send(res, 429, { error: 'Too many attempts. Wait a few minutes.' });
  let body; try { body = await readJson(req); } catch { return send(res, 400, { error: 'Bad request' }); }
  if (!checkPasscode(body.passcode)) return send(res, 401, { error: 'Wrong passcode' });
  send(res, 200, { token: mentorToken() });
}
