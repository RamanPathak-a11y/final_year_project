'use strict';
// Checks an uploaded image held in memory: size, declared mime type, and the real file signature.
// The Content-Type header alone is never trusted.

const MAX_BYTES = 4 * 1024 * 1024; // about 4 MB after client-side downscaling

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

function sniff(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

// Returns { ok: true, mime } or { ok: false, status, error }.
function checkImage(file) {
  if (!file || !file.buffer) return { ok: false, status: 400, error: 'No image was sent.' };
  if (file.size > MAX_BYTES || file.buffer.length > MAX_BYTES) {
    return { ok: false, status: 413, error: 'The photo is too large. Please try a smaller photo.' };
  }
  if (!ALLOWED.includes(file.mimetype)) {
    return { ok: false, status: 415, error: 'Only JPEG, PNG or WebP photos can be read.' };
  }
  const real = sniff(file.buffer);
  if (!real) return { ok: false, status: 415, error: 'This file is not a JPEG, PNG or WebP image.' };
  if (real !== file.mimetype) return { ok: false, status: 415, error: 'The file type does not match its contents.' };
  return { ok: true, mime: real };
}

module.exports = { checkImage, sniff, MAX_BYTES, ALLOWED };
