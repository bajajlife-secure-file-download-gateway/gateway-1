const jwt = require('jsonwebtoken');
const config = require('../config');

/**
 * Generate a signed download token (JWT) for a specific file + user.
 * @param {string} fileId   — opaque file identifier from the registry
 * @param {string} email    — recipient e-mail address
 * @param {string} [expiresIn] — e.g. '24h', '7d'
 * @returns {string} signed JWT
 */
function generateDownloadToken(fileId, email, expiresIn) {
    return jwt.sign(
        { fileId, email, purpose: 'file-download' },
        config.jwt.secret,
        { expiresIn: expiresIn || config.jwt.expiry }
    );
}

/**
 * Verify and decode a download token.
 * @param {string} token
 * @returns {{ fileId: string, email: string, purpose: string, iat: number, exp: number }}
 */
function verifyDownloadToken(token) {
    return jwt.verify(token, config.jwt.secret);
}

module.exports = { generateDownloadToken, verifyDownloadToken };
