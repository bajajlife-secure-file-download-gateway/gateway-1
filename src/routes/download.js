const express = require('express');
const router = express.Router();
const path = require('path');
const { authenticate } = require('../middleware/auth');
const { lookupFile } = require('../services/fileRegistry');
const sftpService = require('../services/sftpService');
const config = require('../config');

/**
 * GET /api/file-info?id=FILE_ID&token=JWT
 * Returns metadata about the file (name, size, expiry) for the download page.
 */
router.get('/api/file-info', authenticate, async (req, res) => {
    try {
        const fileId = req.query.id || req.user.fileId;
        if (!fileId) {
            return res.status(400).json({ error: 'Missing file ID', code: 'MISSING_FILE_ID' });
        }

        const entry = lookupFile(fileId);
        if (!entry) {
            return res.status(404).json({ error: 'File not found or link revoked', code: 'FILE_NOT_FOUND' });
        }

        // Try to get file size from SFTP
        let fileSize = null;
        let available = false;
        try {
            const remotePath = path.posix.join(config.sftp.basePath, entry.sftpPath);
            const stat = await sftpService.stat(remotePath);
            fileSize = stat.size;
            available = true;
        } catch {
            // SFTP may not be reachable in dev — still return metadata
            available = false;
        }

        return res.json({
            id: entry.id,
            name: entry.originalName,
            size: fileSize,
            available,
            createdAt: entry.createdAt,
            userEmail: req.user.email,
        });
    } catch (err) {
        console.error('[Download] file-info error:', err.message);
        return res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /download?id=FILE_ID&token=JWT
 * Authenticates the user, fetches the file from SFTP, streams it to the browser.
 */
router.get('/download', authenticate, async (req, res) => {
    try {
        const fileId = req.query.id || req.user.fileId;
        if (!fileId) {
            return res.status(400).json({ error: 'Missing file ID', code: 'MISSING_FILE_ID' });
        }

        const entry = lookupFile(fileId);
        if (!entry) {
            return res.status(404).json({ error: 'File not found or link revoked', code: 'FILE_NOT_FOUND' });
        }

        const remotePath = path.posix.join(config.sftp.basePath, entry.sftpPath);

        // Get file stat for Content-Length
        let fileSize;
        try {
            const stat = await sftpService.stat(remotePath);
            fileSize = stat.size;
        } catch (err) {
            console.error('[Download] SFTP stat error:', err.message);
            return res.status(502).json({
                error: 'Unable to reach internal file server',
                code: 'SFTP_UNAVAILABLE',
            });
        }

        // Set response headers for file download
        const mimeTypes = {
            '.pdf': 'application/pdf',
            '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            '.xls': 'application/vnd.ms-excel',
            '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            '.doc': 'application/msword',
            '.csv': 'text/csv',
            '.zip': 'application/zip',
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.txt': 'text/plain',
        };

        const ext = path.extname(entry.originalName).toLowerCase();
        const contentType = mimeTypes[ext] || 'application/octet-stream';

        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${entry.originalName}"`);
        if (fileSize) res.setHeader('Content-Length', fileSize);
        res.setHeader('X-Content-Type-Options', 'nosniff');

        // Stream the file from SFTP → response
        const readStream = await sftpService.createReadStream(remotePath);

        readStream.on('error', (err) => {
            console.error('[Download] Stream error:', err.message);
            if (!res.headersSent) {
                res.status(502).json({ error: 'File transfer failed' });
            }
        });

        readStream.pipe(res);

        console.log(`[Download] Streaming ${entry.originalName} to ${req.user.email}`);
    } catch (err) {
        console.error('[Download] Unexpected error:', err.message);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Internal server error' });
        }
    }
});

module.exports = router;
