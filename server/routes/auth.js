'use strict';
// Accounts: register, sign in, sign out, current user. Email + password only.
const express = require('express');
const rateLimit = require('express-rate-limit');
const { hashPassword, verifyPassword, dummyVerify, MIN_LENGTH, MAX_LENGTH } = require('../lib/auth/password');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function cleanEmail(v) {
  return typeof v === 'string' ? v.trim().toLowerCase() : '';
}

function authRouter({ store, sessions, limit }) {
  const router = express.Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: limit || Number(process.env.AUTH_RATE_LIMIT) || 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { ok: false, error: 'Too many attempts. Please wait a few minutes and try again.' },
  });

  router.post('/register', limiter, async (req, res, next) => {
    try {
      const b = req.body || {};
      const fields = {};
      const name = typeof b.name === 'string' ? b.name.trim() : '';
      const email = cleanEmail(b.email);
      const password = typeof b.password === 'string' ? b.password : '';
      if (!name) fields.name = 'Enter your name.';
      else if (name.length > 80) fields.name = 'Use 80 characters or fewer.';
      if (!EMAIL.test(email) || email.length > 254) fields.email = 'Enter a valid email address, like you@example.com.';
      if (password.length < MIN_LENGTH) fields.password = `Use at least ${MIN_LENGTH} characters.`;
      else if (password.length > MAX_LENGTH) fields.password = `Use ${MAX_LENGTH} characters or fewer.`;
      if (b.acceptTerms !== true) fields.acceptTerms = 'Please agree to the Terms and Privacy policy.';
      if (Object.keys(fields).length) return res.status(400).json({ ok: false, error: 'Please fix the highlighted fields.', fields });

      let user;
      try {
        user = await store.createUser({ name, email, passwordHash: await hashPassword(password) });
      } catch (err) {
        if (err.code === 'duplicate') {
          return res.status(409).json({ ok: false, error: 'An account with this email already exists.', fields: { email: 'An account with this email already exists. Sign in instead.' } });
        }
        throw err;
      }
      sessions.issue(res, user.id);
      return res.status(201).json({ ok: true, user });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/login', limiter, async (req, res, next) => {
    try {
      const email = cleanEmail(req.body && req.body.email);
      const password = req.body && typeof req.body.password === 'string' ? req.body.password : '';
      const wrong = () => res.status(401).json({ ok: false, error: 'Email or password is incorrect.' });
      if (!email || !password || password.length > MAX_LENGTH) return wrong();
      const found = await store.findByEmailWithHash(email);
      if (!found) {
        await dummyVerify(password);
        return wrong();
      }
      if (!(await verifyPassword(password, found.passwordHash))) return wrong();
      sessions.issue(res, found.id);
      return res.json({ ok: true, user: { id: found.id, name: found.name, email: found.email, createdAt: found.createdAt } });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout', (req, res) => {
    sessions.clear(res);
    res.json({ ok: true });
  });

  router.get('/me', (req, res) => {
    res.json({ ok: true, user: req.user || null });
  });

  return router;
}

module.exports = authRouter;
