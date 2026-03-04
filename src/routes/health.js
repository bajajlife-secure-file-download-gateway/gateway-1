const express = require('express');
const router = express.Router();

/**
 * GET /health
 * Liveness / readiness probe.
 */
router.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        service: 'secure-file-gateway',
        timestamp: new Date().toISOString(),
        uptime: Math.floor(process.uptime()),
    });
});

module.exports = router;
