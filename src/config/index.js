require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT, 10) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',

  sftp: {
    host: process.env.SFTP_HOST || 'localhost',
    port: parseInt(process.env.SFTP_PORT, 10) || 22,
    username: process.env.SFTP_USERNAME || 'sftpuser',
    password: process.env.SFTP_PASSWORD || 'sftppass',
    basePath: process.env.SFTP_BASE_PATH || '/upload',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'change-me',
    expiry: process.env.TOKEN_EXPIRY || '24h',
  },

  admin: {
    apiKey: process.env.ADMIN_API_KEY || 'change-me-admin-key',
  },

  azureAd: {
    tenantId: process.env.AZURE_AD_TENANT_ID || '',
    clientId: process.env.AZURE_AD_CLIENT_ID || '',
    clientSecret: process.env.AZURE_AD_CLIENT_SECRET || '',
    get enabled() {
      return !!(this.tenantId && this.clientId);
    },
  },

  cors: {
    allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
  },
};
