import { hasAi, hasDb, mentorLocked, send } from './_lib.js';
export default function handler(req, res) {
  send(res, 200, { ok: true, ai: hasAi(), db: hasDb(), mentorLock: mentorLocked(), model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5' });
}
