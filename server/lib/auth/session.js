'use strict';
// Signed session token in an httpOnly cookie. The token holds only the user id.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const COOKIE = 'fls_session';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function createSessions({ secret, secure }) {
  const key = secret || crypto.randomBytes(32).toString('hex'); // dev only: sessions end on restart
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: Boolean(secure), path: '/', maxAge: MAX_AGE_MS };

  return {
    COOKIE,
    issue(res, userId) {
      const token = jwt.sign({ sub: String(userId) }, key, { algorithm: 'HS256', expiresIn: Math.floor(MAX_AGE_MS / 1000) });
      res.cookie(COOKIE, token, cookieOptions);
    },
    clear(res) {
      res.clearCookie(COOKIE, { ...cookieOptions, maxAge: undefined });
    },
    // Returns the user id from a valid cookie, or null.
    read(req) {
      const token = req.cookies && req.cookies[COOKIE];
      if (!token) return null;
      try {
        const payload = jwt.verify(token, key, { algorithms: ['HS256'] });
        return typeof payload.sub === 'string' ? payload.sub : null;
      } catch {
        return null;
      }
    },
  };
}

module.exports = { createSessions, COOKIE };
