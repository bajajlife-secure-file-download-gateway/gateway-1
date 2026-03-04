const SftpClient = require('ssh2-sftp-client');
const config = require('../config');

/** @type {SftpClient|null} */
let client = null;
let connected = false;

/**
 * Get a connected SFTP client (re-uses existing connection).
 * @returns {Promise<SftpClient>}
 */
async function getClient() {
    if (client && connected) return client;

    client = new SftpClient('secure-file-gateway');

    client.on('error', (err) => {
        console.error('[SFTP] Connection error:', err.message);
        connected = false;
    });

    client.on('end', () => {
        console.log('[SFTP] Connection ended');
        connected = false;
    });

    await client.connect({
        host: config.sftp.host,
        port: config.sftp.port,
        username: config.sftp.username,
        password: config.sftp.password,
        readyTimeout: 10000,
        retries: 2,
        retry_factor: 2,
        retry_minTimeout: 2000,
    });

    connected = true;
    console.log(`[SFTP] Connected to ${config.sftp.host}:${config.sftp.port}`);
    return client;
}

/**
 * Get file metadata (stat) from the SFTP server.
 * @param {string} remotePath
 * @returns {Promise<{ name: string, size: number, modifyTime: number }>}
 */
async function stat(remotePath) {
    const sftp = await getClient();
    const info = await sftp.stat(remotePath);
    return {
        name: remotePath.split('/').pop(),
        size: info.size,
        modifyTime: info.modifyTime,
    };
}

/**
 * Create a readable stream for a remote file.
 * @param {string} remotePath
 * @returns {Promise<import('stream').Readable>}
 */
async function createReadStream(remotePath) {
    const sftp = await getClient();
    return sftp.createReadStream(remotePath);
}

/**
 * List files in a remote directory.
 * @param {string} remotePath
 * @returns {Promise<Array>}
 */
async function list(remotePath) {
    const sftp = await getClient();
    return sftp.list(remotePath);
}

/**
 * Disconnect gracefully.
 */
async function disconnect() {
    if (client) {
        await client.end();
        connected = false;
        client = null;
        console.log('[SFTP] Disconnected');
    }
}

module.exports = { getClient, stat, createReadStream, list, disconnect };
