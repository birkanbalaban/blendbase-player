const fs = require('node:fs');
const path = require('node:path');

const ALLOWED_KEYS = Object.freeze(['spotify_tokens', 'soundcloud_tokens', 'soundcloud_client_secret']);
const ALLOWED_KEY_SET = new Set(ALLOWED_KEYS);
const MAX_VALUE_BYTES = 4 * 1024 * 1024;
const MAX_FILE_BYTES = 12 * 1024 * 1024;

function isAllowedKey(key) {
  return typeof key === 'string' && ALLOWED_KEY_SET.has(key);
}

function normalizeStore(value) {
  const normalized = Object.create(null);
  if (!value || typeof value !== 'object' || Array.isArray(value)) return normalized;
  for (const key of ALLOWED_KEYS) {
    const encrypted = value[key];
    if (typeof encrypted === 'string' && Buffer.byteLength(encrypted, 'utf8') <= MAX_VALUE_BYTES) normalized[key] = encrypted;
  }
  return normalized;
}

function createSecureStore(filePath, fileSystem = fs) {
  if (!filePath) throw new Error('Secure store path is required');

  function read() {
    try {
      if (fileSystem.statSync(filePath).size > MAX_FILE_BYTES) return Object.create(null);
      return normalizeStore(JSON.parse(fileSystem.readFileSync(filePath, 'utf8')));
    } catch (_) {
      return Object.create(null);
    }
  }

  function write(value) {
    const normalized = normalizeStore(value);
    const directory = path.dirname(filePath);
    const temporaryPath = `${filePath}.${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`;
    let descriptor = null;
    fileSystem.mkdirSync(directory, { recursive: true, mode: 0o700 });
    try {
      descriptor = fileSystem.openSync(temporaryPath, 'wx', 0o600);
      fileSystem.writeFileSync(descriptor, JSON.stringify(normalized), 'utf8');
      fileSystem.fsyncSync(descriptor);
      fileSystem.closeSync(descriptor);
      descriptor = null;
      fileSystem.renameSync(temporaryPath, filePath);
      fileSystem.chmodSync(filePath, 0o600);
    } catch (error) {
      if (descriptor !== null) {
        try { fileSystem.closeSync(descriptor); } catch (_) {}
      }
      try { fileSystem.unlinkSync(temporaryPath); } catch (_) {}
      throw error;
    }
    return normalized;
  }

  function get(key) {
    return isAllowedKey(key) ? read()[key] || null : null;
  }

  function set(key, encryptedValue) {
    if (!isAllowedKey(key) || typeof encryptedValue !== 'string' || Buffer.byteLength(encryptedValue, 'utf8') > MAX_VALUE_BYTES) return false;
    write({ ...read(), [key]: encryptedValue });
    return true;
  }

  function remove(key) {
    if (!isAllowedKey(key)) return false;
    const current = read();
    if (!Object.prototype.hasOwnProperty.call(current, key)) return true;
    delete current[key];
    write(current);
    return true;
  }

  return { read, write, get, set, remove };
}

module.exports = { ALLOWED_KEYS, MAX_VALUE_BYTES, MAX_FILE_BYTES, isAllowedKey, normalizeStore, createSecureStore };
