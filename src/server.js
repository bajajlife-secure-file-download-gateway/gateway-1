const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const path = require('path');
const config = require('./config');

const app = express();

/* ── Security Middleware ───────────────────────────────── */
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'"],
        },
    },
}));

app.use(cors({
    origin: config.cors.allowedOrigins,
    methods: ['GET', 'POST', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key'],
}));

app.use(express.json());

/* ── Rate Limiting ────────────────────────────────────── */
const downloadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    message: { error: 'Too many requests, please try again later', code: 'RATE_LIMITED' },
    standardHeaders: true,
    legacyHeaders: false,
});

const adminLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    message: { error: 'Too many admin requests', code: 'RATE_LIMITED' },
});

/* ── Static Files ─────────────────────────────────────── */
app.use(express.static(path.join(__dirname, '..', 'public')));

/* ── Routes ───────────────────────────────────────────── */
const downloadRoutes = require('./routes/download');
const adminRoutes = require('./routes/admin');
const healthRoutes = require('./routes/health');

app.use('/', downloadLimiter, downloadRoutes);
app.use('/admin', adminLimiter, adminRoutes);
app.use('/', healthRoutes);

/* ── 404 Handler ──────────────────────────────────────── */
app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
});

/* ── Global Error Handler ─────────────────────────────── */
app.use((err, req, res, _next) => {
    console.error('[Server] Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

/* ── Start Server ─────────────────────────────────────── */
const server = app.listen(config.port, () => {
    console.log(`
╔══════════════════════════════════════════════════╗
║   🔒  Secure File Gateway                       ║
║   ────────────────────────────────────────────   ║
║   Port:     ${String(config.port).padEnd(36)}║
║   Env:      ${String(config.nodeEnv).padEnd(36)}║
║   SFTP:     ${String(config.sftp.host + ':' + config.sftp.port).padEnd(36)}║
╚══════════════════════════════════════════════════╝
  `);
});

/* ── Graceful Shutdown ────────────────────────────────── */
async function shutdown(signal) {
    console.log(`\n[Server] ${signal} received — shutting down gracefully...`);
    const sftpService = require('./services/sftpService');
    await sftpService.disconnect();
    server.close(() => {
        console.log('[Server] HTTP server closed');
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = app;
