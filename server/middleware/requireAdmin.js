const crypto = require('crypto');

// Staff only: the request must carry the admin key in the x-admin-key header.
// Wrong guesses are counted per IP, so the key cannot be brute forced.
const MAX_FAILS = 10;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map(); // ip -> { count, resetAt }

// Hash both sides first, so the comparison is constant time even when lengths differ
function sameKey(given, expected) {
  const a = crypto.createHash('sha256').update(String(given)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = (req, res, next) => {
  const expected = process.env.ADMIN_KEY;
  if (!expected) {
    return res.status(500).json({ error: 'ADMIN_KEY is not set on the server' });
  }

  const now = Date.now();
  const entry = failures.get(req.ip);
  const active = entry && now < entry.resetAt ? entry : null;

  if (active && active.count >= MAX_FAILS) {
    return res.status(429).json({ error: 'Too many wrong attempts. Try again in a few minutes.' });
  }

  if (sameKey(req.get('x-admin-key') || '', expected)) {
    failures.delete(req.ip);
    return next();
  }

  const updated = active || { count: 0, resetAt: now + WINDOW_MS };
  updated.count += 1;
  failures.set(req.ip, updated);
  return res.status(401).json({ error: 'Admin key required' });
};