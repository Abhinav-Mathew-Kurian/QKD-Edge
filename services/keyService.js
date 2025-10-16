// services/keyService.js
const crypto = require('crypto');

function generateSensorKeyBase64() {
  return crypto.randomBytes(32).toString('base64'); // 32 bytes = 256 bits
}

function validateKeyBase64(k) {
  try {
    const b = Buffer.from(k, 'base64');
    return b.length === 32;
  } catch (e) { return false; }
}

module.exports = { generateSensorKeyBase64, validateKeyBase64 };
