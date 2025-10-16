const crypto = require('crypto');

/**
 * Encrypt payload using AES-256-GCM
 */
function encryptPayload(payload, keyBase64) {
  if (!keyBase64) throw new Error('Encryption key is missing!');

  const key = Buffer.from(keyBase64, 'base64');
  const iv = crypto.randomBytes(12); // 96-bit IV for GCM
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return {
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

/**
 * Decrypt payload using AES-256-GCM
 */
function decryptPayload(encryptedData, keyBase64) {
  if (!keyBase64) throw new Error('Decryption key is missing!');

  const key = Buffer.from(keyBase64, 'base64');
  const iv = Buffer.from(encryptedData.iv, 'base64');
  const authTag = Buffer.from(encryptedData.authTag, 'base64');
  const ciphertext = Buffer.from(encryptedData.ciphertext, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final()
  ]);

  return JSON.parse(decrypted.toString('utf8'));
}

module.exports = { 
  encryptPayload, 
  decryptPayload 
};