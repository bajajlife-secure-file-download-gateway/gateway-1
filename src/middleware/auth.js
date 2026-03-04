const { verifyDownloadToken } = require('../services/tokenService');

/**
 * Express middleware — authenticates a request using either:
 *   1. A JWT download token (query param `token` or Authorization header)
 *   2. (Future) Azure AD bearer token
 *
 * On success, sets `req.user` with decoded claims.
 */
function authenticate(req, res, next) {
    // ── 1. Try token from query string (email-link flow) ──
    const queryToken = req.query.token;
    if (queryToken) {
        try {
            const decoded = verifyDownloadToken(queryToken);
            req.user = { email: decoded.email, fileId: decoded.fileId, source: 'token' };
            return next();
        } catch (err) {
            if (err.name === 'TokenExpiredError') {
                return res.status(403).json({ error: 'Link has expired', code: 'TOKEN_EXPIRED' });
            }
            // fall through to next strategy
        }
    }

    // ── 2. Try Bearer token from Authorization header ──
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const bearerToken = authHeader.slice(7);
        try {
            const decoded = verifyDownloadToken(bearerToken);
            req.user = { email: decoded.email, fileId: decoded.fileId, source: 'bearer' };
            return next();
        } catch (err) {
            if (err.name === 'TokenExpiredError') {
                return res.status(403).json({ error: 'Token has expired', code: 'TOKEN_EXPIRED' });
            }
            // fall through
        }
    }

    // ── 3. No valid credentials ──
    return res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
}

/**
 * Admin middleware — validates `x-api-key` header.
 */
function adminAuth(req, res, next) {
    const config = require('../config');
    const apiKey = req.headers['x-api-key'];
    if (!apiKey || apiKey !== config.admin.apiKey) {
        return res.status(401).json({ error: 'Invalid admin API key', code: 'ADMIN_UNAUTHORIZED' });
    }
    req.user = { role: 'admin', source: 'api-key' };
    next();
}

module.exports = { authenticate, adminAuth };
