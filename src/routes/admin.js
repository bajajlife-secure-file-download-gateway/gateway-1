const express = require('express');
const router = express.Router();
const { adminAuth } = require('../middleware/auth');
const { registerFile, listFiles, revokeFile, lookupFile } = require('../services/fileRegistry');
const { generateDownloadToken } = require('../services/tokenService');
const config = require('../config');

/**
 * POST /admin/files
 * Register a new file from the SFTP server.
 * Body: { sftpPath: string, originalName?: string }
 */
router.post('/files', adminAuth, (req, res) => {
    const { sftpPath, originalName } = req.body;
    if (!sftpPath) {
        return res.status(400).json({ error: 'sftpPath is required' });
    }

    const entry = registerFile(sftpPath, originalName);
    return res.status(201).json({ message: 'File registered', file: entry });
});

/**
 * GET /admin/files
 * List all registered files.
 */
router.get('/files', adminAuth, (req, res) => {
    return res.json({ files: listFiles() });
});

/**
 * DELETE /admin/files/:id
 * Revoke a registered file.
 */
router.delete('/files/:id', adminAuth, (req, res) => {
    const removed = revokeFile(req.params.id);
    if (!removed) {
        return res.status(404).json({ error: 'File not found' });
    }
    return res.json({ message: 'File revoked' });
});

/**
 * POST /admin/links
 * Generate a secure download link for a registered file.
 * Body: { fileId: string, email: string, expiresIn?: string }
 */
router.post('/links', adminAuth, (req, res) => {
    const { fileId, email, expiresIn } = req.body;
    if (!fileId || !email) {
        return res.status(400).json({ error: 'fileId and email are required' });
    }

    const entry = lookupFile(fileId);
    if (!entry) {
        return res.status(404).json({ error: 'File not found in registry' });
    }

    const token = generateDownloadToken(fileId, email, expiresIn);
    const baseUrl = req.protocol + '://' + req.get('host');

    return res.status(201).json({
        message: 'Download link generated',
        link: `${baseUrl}/?id=${fileId}&token=${token}`,
        downloadUrl: `${baseUrl}/download?id=${fileId}&token=${token}`,
        token,
        expiresIn: expiresIn || config.jwt.expiry,
        file: entry,
        recipient: email,
    });
});

module.exports = router;
