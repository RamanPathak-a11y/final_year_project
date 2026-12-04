'use strict';
// In-memory account store: used by tests and by local development without MONGODB_URI.
// Everything is lost when the server restarts.
const crypto = require('crypto');

const MAX_SCANS_PER_USER = 200;

function createMemoryStore() {
  const users = new Map(); // id -> user
  const byEmail = new Map(); // email -> id
  const scans = new Map(); // userId -> [scan], newest first

  const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt };

  return {
    kind: 'memory',
    async createUser({ name, email, passwordHash }) {
      if (byEmail.has(email)) {
        const e = new Error('duplicate');
        e.code = 'duplicate';
        throw e;
      }
      const user = { id: crypto.randomUUID(), name, email, passwordHash, createdAt: new Date().toISOString() };
      users.set(user.id, user);
      byEmail.set(email, user.id);
      return publicUser(user);
    },
    async findByEmailWithHash(email) {
      const id = byEmail.get(email);
      return id ? { ...users.get(id) } : null;
    },
    async findById(id) {
      return publicUser(users.get(id)) || null;
    },
    async addScan(userId, scan) {
      const list = scans.get(userId) || [];
      const saved = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...scan };
      list.unshift(saved);
      scans.set(userId, list.slice(0, MAX_SCANS_PER_USER));
      return saved;
    },
    async listScans(userId, limit = 50) {
      return (scans.get(userId) || []).slice(0, limit);
    },
    async getScan(userId, id) {
      return (scans.get(userId) || []).find((s) => s.id === id) || null;
    },
    async deleteScan(userId, id) {
      const list = scans.get(userId) || [];
      const next = list.filter((s) => s.id !== id);
      scans.set(userId, next);
      return next.length !== list.length;
    },
    async close() {},
  };
}

module.exports = { createMemoryStore, MAX_SCANS_PER_USER };
