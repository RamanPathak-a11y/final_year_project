'use strict';
// MongoDB account store (MongoDB Atlas in production). Same interface as memoryStore.
const mongoose = require('mongoose');
const { MAX_SCANS_PER_USER } = require('./memoryStore');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true },
);

// A saved scan: the reviewed text, the numbers and the verdict. Never a photo.
const scanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: String,
    ingredientsText: { type: String, maxlength: 5000 },
    nutrition: { type: Object, default: {} },
    overall: String,
    layers: { type: Object, default: {} },
    reasons: { type: Array, default: [] },
    dataVersion: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
scanSchema.index({ userId: 1, createdAt: -1 });

const publicUser = (u) => u && { id: String(u._id), name: u.name, email: u.email, createdAt: u.createdAt };
const publicScan = (s) => {
  if (!s) return null;
  const { _id, userId, __v, ...rest } = s; // eslint-disable-line no-unused-vars
  return { id: String(_id), ...rest, createdAt: s.createdAt };
};

async function createMongoStore(uri) {
  const conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 10000 }).asPromise();
  const User = conn.model('User', userSchema);
  const Scan = conn.model('Scan', scanSchema);
  await Promise.all([User.init(), Scan.init()]); // builds the unique email index
  const validId = (id) => mongoose.isValidObjectId(id);

  return {
    kind: 'mongo',
    async createUser({ name, email, passwordHash }) {
      try {
        return publicUser(await User.create({ name, email, passwordHash }));
      } catch (err) {
        if (err && err.code === 11000) {
          const e = new Error('duplicate');
          e.code = 'duplicate';
          throw e;
        }
        throw err;
      }
    },
    async findByEmailWithHash(email) {
      const u = await User.findOne({ email }).lean();
      return u ? { id: String(u._id), name: u.name, email: u.email, passwordHash: u.passwordHash, createdAt: u.createdAt } : null;
    },
    async findById(id) {
      if (!validId(id)) return null;
      return publicUser(await User.findById(id).lean());
    },
    async addScan(userId, scan) {
      const saved = await Scan.create({ userId, ...scan });
      // Keep each user's history bounded.
      const old = await Scan.find({ userId }).sort({ createdAt: -1 }).skip(MAX_SCANS_PER_USER).select('_id').lean();
      if (old.length) await Scan.deleteMany({ _id: { $in: old.map((o) => o._id) } });
      return publicScan(saved.toObject());
    },
    async listScans(userId, limit = 50) {
      return (await Scan.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean()).map(publicScan);
    },
    async getScan(userId, id) {
      if (!validId(id)) return null;
      return publicScan(await Scan.findOne({ _id: id, userId }).lean());
    },
    async deleteScan(userId, id) {
      if (!validId(id)) return false;
      const r = await Scan.deleteOne({ _id: id, userId });
      return r.deletedCount === 1;
    },
    async close() {
      await conn.close();
    },
  };
}

module.exports = { createMongoStore };
