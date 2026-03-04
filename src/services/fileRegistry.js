const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const REGISTRY_FILE = path.join(__dirname, '..', '..', 'data', 'file-registry.json');

/** @type {Map<string, { id: string, originalName: string, sftpPath: string, createdAt: string }>} */
let registry = new Map();

/* ── Persistence helpers ────────────────────────────────── */

function ensureDataDir() {
    const dir = path.dirname(REGISTRY_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function loadRegistry() {
    try {
        if (fs.existsSync(REGISTRY_FILE)) {
            const raw = JSON.parse(fs.readFileSync(REGISTRY_FILE, 'utf-8'));
            registry = new Map(Object.entries(raw));
        }
    } catch {
        registry = new Map();
    }
}

function saveRegistry() {
    ensureDataDir();
    const obj = Object.fromEntries(registry);
    fs.writeFileSync(REGISTRY_FILE, JSON.stringify(obj, null, 2), 'utf-8');
}

/* ── Public API ─────────────────────────────────────────── */

/**
 * Register a file and get a unique opaque fileId.
 * @param {string} sftpPath — path on the SFTP server
 * @param {string} [originalName] — friendly filename for Content-Disposition
 * @returns {{ id: string, originalName: string, sftpPath: string, createdAt: string }}
 */
function registerFile(sftpPath, originalName) {
    const id = uuidv4().replace(/-/g, '').slice(0, 12).toUpperCase();
    const entry = {
        id,
        originalName: originalName || path.basename(sftpPath),
        sftpPath,
        createdAt: new Date().toISOString(),
    };
    registry.set(id, entry);
    saveRegistry();
    return entry;
}

/**
 * Look up a file by its opaque fileId.
 * @param {string} fileId
 * @returns {object|null}
 */
function lookupFile(fileId) {
    return registry.get(fileId) || null;
}

/**
 * List all registered files.
 * @returns {object[]}
 */
function listFiles() {
    return Array.from(registry.values());
}

/**
 * Revoke (un-register) a file.
 * @param {string} fileId
 * @returns {boolean}
 */
function revokeFile(fileId) {
    const existed = registry.delete(fileId);
    if (existed) saveRegistry();
    return existed;
}

// Load persisted data on startup
loadRegistry();

module.exports = { registerFile, lookupFile, listFiles, revokeFile };
