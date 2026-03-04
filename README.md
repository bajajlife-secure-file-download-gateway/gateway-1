<![CDATA[<div align="center">

# 🔒 Secure File Gateway

**A DMZ-deployed web application that authenticates users and streams files from an internal SFTP server — without ever exposing the SFTP endpoint externally.**

[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)](https://expressjs.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)](Dockerfile)

</div>

---

## 📋 Table of Contents

- [Architecture](#architecture)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Usage](#usage)
- [API Reference](#api-reference)
- [Docker Deployment](#docker-deployment)
- [Security](#security)
- [Project Structure](#project-structure)

---

## 🏗️ Architecture

```
User Browser
     │
     ▼
 Internet
     │
     ▼
┌──────────────────────────────────┐
│   Secure File Gateway (DMZ)     │
│   ─────────────────────────     │
│   • JWT / Token Authentication  │
│   • Rate Limiting & Helmet      │
│   • File Registry (ID → Path)   │
│   • SFTP Streaming Proxy        │
└──────────────────────────────────┘
     │
     ▼
 Internal Network
     │
     ▼
┌──────────────────────────────────┐
│   DR SFTP Server                │
│   (Never exposed externally)    │
└──────────────────────────────────┘
```

### How It Works

1. **Admin registers** an SFTP file via the Admin Panel or API → receives an opaque `fileId`
2. **Admin generates** a secure, time-limited download link for a specific recipient
3. **Sales team receives** the link via email (e.g., `https://files.company.com/?id=XYZ123&token=JWT...`)
4. **User clicks link** → Gateway validates the JWT token, checks expiry, and shows file info
5. **User downloads** → Gateway fetches the file from the internal SFTP server and **streams** it to the browser
6. ✅ **SFTP server is never exposed** to the internet

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🔐 **JWT Token Auth** | Time-limited, signed download links with configurable expiry |
| 🏢 **Azure AD Ready** | Pluggable SSO authentication (Azure AD / OAuth) |
| 📁 **File Registry** | Opaque file IDs prevent path traversal — SFTP paths never exposed |
| 🌊 **Streaming Downloads** | Files streamed directly from SFTP → browser (no temp storage) |
| 📊 **Progress Tracking** | Real-time download progress with byte counters |
| 🛡️ **Security Hardened** | Helmet, CORS, rate limiting, non-root Docker |
| 🎨 **Premium UI** | Dark-themed glassmorphism download page with animations |
| 🔧 **Admin Panel** | Web-based UI for registering files and generating links |
| 🏥 **Health Checks** | Built-in `/health` endpoint for load balancer probes |
| 🐳 **Docker Ready** | Multi-stage Dockerfile + Compose with test SFTP server |

---

## 🛠️ Tech Stack

- **Runtime**: Node.js 20+
- **Framework**: Express.js 4.x
- **SFTP Client**: ssh2-sftp-client
- **Auth**: JSON Web Tokens (jsonwebtoken)
- **Security**: Helmet, cors, express-rate-limit
- **Frontend**: Vanilla HTML/CSS/JS with Inter font
- **Container**: Docker + Docker Compose

---

## 🚀 Getting Started

### Prerequisites

- [Node.js 20+](https://nodejs.org) installed
- (Optional) [Docker](https://www.docker.com) for containerized deployment

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/secure-file-gateway.git
cd secure-file-gateway

# Install dependencies
npm install

# Copy and configure environment
cp .env.example .env
# Edit .env with your SFTP and auth settings
```

### Start the Server

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

The server starts at **http://localhost:3000**.

```
╔══════════════════════════════════════════════════╗
║   🔒  Secure File Gateway                       ║
║   ────────────────────────────────────────────   ║
║   Port:     3000                                ║
║   Env:      development                         ║
║   SFTP:     localhost:2222                      ║
╚══════════════════════════════════════════════════╝
```

---

## ⚙️ Configuration

All configuration is via environment variables (`.env` file):

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `NODE_ENV` | `development` | Environment (`development` / `production`) |
| `SFTP_HOST` | `localhost` | Internal SFTP server hostname |
| `SFTP_PORT` | `22` | SFTP server port |
| `SFTP_USERNAME` | `sftpuser` | SFTP login username |
| `SFTP_PASSWORD` | `sftppass` | SFTP login password |
| `SFTP_BASE_PATH` | `/upload` | Base directory on the SFTP server |
| `JWT_SECRET` | — | **Required.** Secret key for signing JWT tokens |
| `TOKEN_EXPIRY` | `24h` | Default download link expiry (`1h`, `7d`, etc.) |
| `ADMIN_API_KEY` | — | **Required.** API key for admin endpoints |
| `AZURE_AD_TENANT_ID` | — | Azure AD tenant (optional, for SSO) |
| `AZURE_AD_CLIENT_ID` | — | Azure AD client ID (optional) |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated CORS origins |

---

## 📖 Usage

### Step 1 — Register a File

Use the **Admin Panel** (http://localhost:3000/admin.html) or the API:

```bash
curl -X POST http://localhost:3000/admin/files \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_ADMIN_KEY" \
  -d '{"sftpPath": "reports/Q4-Sales.pdf", "originalName": "Q4 Sales Report.pdf"}'
```

Response:
```json
{
  "message": "File registered",
  "file": {
    "id": "A1B2C3D4E5F6",
    "originalName": "Q4 Sales Report.pdf",
    "sftpPath": "reports/Q4-Sales.pdf",
    "createdAt": "2026-03-04T15:30:00.000Z"
  }
}
```

### Step 2 — Generate a Secure Link

```bash
curl -X POST http://localhost:3000/admin/links \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_ADMIN_KEY" \
  -d '{"fileId": "A1B2C3D4E5F6", "email": "john@company.com", "expiresIn": "24h"}'
```

Response:
```json
{
  "message": "Download link generated",
  "link": "http://localhost:3000/?id=A1B2C3D4E5F6&token=eyJhbG...",
  "downloadUrl": "http://localhost:3000/download?id=A1B2C3D4E5F6&token=eyJhbG...",
  "expiresIn": "24h",
  "recipient": "john@company.com"
}
```

### Step 3 — Share the Link

Send the `link` URL to the recipient via email. When they open it:

1. The gateway validates the JWT token
2. Shows file info (name, size, expiry countdown)
3. User clicks **Download** → file streams from SFTP to browser

### PowerShell (Windows)

```powershell
# Register a file
Invoke-RestMethod -Uri http://localhost:3000/admin/files `
  -Method POST `
  -Headers @{ "Content-Type"="application/json"; "x-api-key"="dev-admin-key" } `
  -Body '{"sftpPath":"reports/Q4-Sales.pdf","originalName":"Q4 Sales Report.pdf"}'

# Generate a link (replace FILE_ID with the ID from above)
Invoke-RestMethod -Uri http://localhost:3000/admin/links `
  -Method POST `
  -Headers @{ "Content-Type"="application/json"; "x-api-key"="dev-admin-key" } `
  -Body '{"fileId":"FILE_ID","email":"john@company.com","expiresIn":"24h"}'
```

---

## 📡 API Reference

### Public Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/health` | None | Health check / readiness probe |
| `GET` | `/api/file-info?id=...&token=...` | JWT token | Get file metadata (name, size, availability) |
| `GET` | `/download?id=...&token=...` | JWT token | Stream file download from SFTP |

### Admin Endpoints

All admin endpoints require the `x-api-key` header.

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/admin/files` | Register a new SFTP file |
| `GET` | `/admin/files` | List all registered files |
| `DELETE` | `/admin/files/:id` | Revoke a file registration |
| `POST` | `/admin/links` | Generate a secure download link |

### Error Codes

| Code | HTTP | Description |
|------|------|-------------|
| `UNAUTHORIZED` | 401 | Missing or invalid authentication |
| `TOKEN_EXPIRED` | 403 | Download link has expired |
| `FILE_NOT_FOUND` | 404 | File ID not in registry or revoked |
| `SFTP_UNAVAILABLE` | 502 | Cannot reach internal SFTP server |
| `RATE_LIMITED` | 429 | Too many requests |

---

## 🐳 Docker Deployment

### Quick Start (with test SFTP server)

```bash
docker-compose up -d --build
```

This starts:
- **Gateway** on port `3000`
- **Test SFTP server** (atmoz/sftp) on port `2222`

### Upload a Test File to the SFTP Container

```bash
docker cp my-report.pdf sftp-server:/home/sftpuser/upload/reports/my-report.pdf
```

### Production Deployment

```bash
# Build only the gateway
docker build -t secure-file-gateway .

# Run with production env
docker run -d \
  --name secure-file-gateway \
  -p 3000:3000 \
  -e JWT_SECRET="your-strong-secret-here" \
  -e ADMIN_API_KEY="your-admin-key" \
  -e SFTP_HOST="internal-sftp.company.lan" \
  -e SFTP_PORT=22 \
  -e SFTP_USERNAME="svc-gateway" \
  -e SFTP_PASSWORD="sftp-password" \
  -e SFTP_BASE_PATH="/data/shared" \
  -e ALLOWED_ORIGINS="https://files.company.com" \
  secure-file-gateway
```

---

## 🛡️ Security

| Layer | Implementation |
|-------|---------------|
| **HTTP Headers** | Helmet.js — CSP, HSTS, X-Content-Type-Options, etc. |
| **CORS** | Restricted to configured origins |
| **Rate Limiting** | 100 req/15min on download routes, 50 req/15min on admin |
| **Auth** | Signed JWT tokens with configurable expiry |
| **Path Traversal** | Opaque file IDs — users never see SFTP paths |
| **SFTP Isolation** | SFTP credentials stay server-side, never sent to the client |
| **Docker** | Non-root user, minimal Alpine image, health checks |
| **Token Revocation** | Revoking a file ID invalidates all existing links |

> ⚠️ **Production Checklist**:
> - Use a strong, random `JWT_SECRET` (≥ 32 characters)
> - Set a unique `ADMIN_API_KEY`
> - Enable HTTPS via a reverse proxy (nginx / Azure App Gateway)
> - Restrict `ALLOWED_ORIGINS` to your production domain
> - Use SSH key auth for SFTP instead of passwords (modify `sftpService.js`)

---

## 📁 Project Structure

```
secure-file-gateway/
├── public/                    # Frontend static files
│   ├── css/
│   │   └── styles.css         # Design system (dark theme, glassmorphism)
│   ├── js/
│   │   └── app.js             # Download page logic (fetch, progress, states)
│   ├── index.html             # Download page
│   └── admin.html             # Admin panel
├── src/                       # Backend source
│   ├── config/
│   │   └── index.js           # Central config (.env reader)
│   ├── middleware/
│   │   └── auth.js            # JWT + API-key auth middleware
│   ├── routes/
│   │   ├── admin.js           # File registration & link generation
│   │   ├── download.js        # File info & SFTP streaming download
│   │   └── health.js          # Health check endpoint
│   ├── services/
│   │   ├── fileRegistry.js    # Opaque fileId ↔ SFTP path mapping
│   │   ├── sftpService.js     # SFTP connection pool & streaming
│   │   └── tokenService.js    # JWT generation & verification
│   └── server.js              # Express app bootstrap
├── data/                      # Auto-created: file registry persistence
├── Dockerfile                 # Multi-stage Node 20 Alpine
├── docker-compose.yml         # Gateway + test SFTP server
├── .env.example               # Environment template
├── .gitignore
├── .dockerignore
└── package.json
```

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).

---

<div align="center">
<sub>Built with ❤️ for secure, internal file delivery</sub>
</div>
]]>
