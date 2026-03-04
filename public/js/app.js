/* ── Secure File Gateway — Download Page Logic ──────── */

(function () {
    'use strict';

    // ── Parse URL Parameters ──────────────────────────────
    const params = new URLSearchParams(window.location.search);
    const fileId = params.get('id');
    const token = params.get('token');

    // ── DOM Refs ──────────────────────────────────────────
    const stateLoading = document.getElementById('stateLoading');
    const stateReady = document.getElementById('stateReady');
    const stateError = document.getElementById('stateError');
    const stateExpired = document.getElementById('stateExpired');
    const stateSuccess = document.getElementById('stateSuccess');

    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    const fileDate = document.getElementById('fileDate');
    const fileIcon = document.getElementById('fileIcon');
    const recipientEmail = document.getElementById('recipientEmail');
    const expireCountdown = document.getElementById('expireCountdown');
    const btnDownload = document.getElementById('btnDownload');
    const btnText = document.getElementById('btnText');
    const progressContainer = document.getElementById('progressContainer');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');

    let downloadUrl = '';

    // ── State Management ──────────────────────────────────
    function showState(state) {
        [stateLoading, stateReady, stateError, stateExpired, stateSuccess].forEach(el => el.style.display = 'none');
        state.style.display = '';
    }

    // ── Helpers ───────────────────────────────────────────
    function formatBytes(bytes) {
        if (!bytes || bytes === 0) return '—';
        const units = ['B', 'KB', 'MB', 'GB'];
        let i = 0;
        let size = bytes;
        while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
        return size.toFixed(i > 0 ? 1 : 0) + ' ' + units[i];
    }

    function getFileEmoji(name) {
        const ext = (name || '').split('.').pop().toLowerCase();
        const map = {
            pdf: '📕', doc: '📘', docx: '📘', xls: '📗', xlsx: '📗', csv: '📊',
            zip: '📦', rar: '📦', png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️',
            mp4: '🎬', mp3: '🎵', txt: '📝', pptx: '📙', ppt: '📙',
        };
        return map[ext] || '📄';
    }

    function decodeJwtPayload(token) {
        try {
            const base64Url = token.split('.')[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            return JSON.parse(atob(base64));
        } catch { return null; }
    }

    // ── Countdown Timer ───────────────────────────────────
    let countdownInterval = null;

    function startCountdown(expUnix) {
        function update() {
            const now = Math.floor(Date.now() / 1000);
            const diff = expUnix - now;
            if (diff <= 0) {
                clearInterval(countdownInterval);
                showState(stateExpired);
                return;
            }
            const h = Math.floor(diff / 3600);
            const m = Math.floor((diff % 3600) / 60);
            const s = diff % 60;
            expireCountdown.textContent = `${h}h ${m}m ${s}s`;
        }
        update();
        countdownInterval = setInterval(update, 1000);
    }

    // ── Initialize ────────────────────────────────────────
    async function init() {
        // If no id/token, show landing
        if (!fileId || !token) {
            showState(stateError);
            document.getElementById('errorTitle').textContent = 'No Download Link';
            document.getElementById('errorDesc').textContent = 'Please use a valid download link from your email to access the file.';
            return;
        }

        // Decode token for expiry/email
        const payload = decodeJwtPayload(token);
        if (payload) {
            if (payload.exp) startCountdown(payload.exp);
            if (payload.email) recipientEmail.textContent = payload.email;
        }

        // Fetch file info
        try {
            const res = await fetch(`/api/file-info?id=${encodeURIComponent(fileId)}&token=${encodeURIComponent(token)}`);
            const data = await res.json();

            if (!res.ok) {
                if (data.code === 'TOKEN_EXPIRED') { showState(stateExpired); return; }
                showState(stateError);
                document.getElementById('errorTitle').textContent = data.code === 'FILE_NOT_FOUND' ? 'File Not Found' : 'Access Denied';
                document.getElementById('errorDesc').textContent = data.error || 'Unable to access this file.';
                return;
            }

            // Populate UI
            fileName.textContent = data.name || 'Unknown File';
            fileSize.textContent = formatBytes(data.size);
            fileDate.textContent = data.createdAt ? new Date(data.createdAt).toLocaleDateString() : '—';
            fileIcon.textContent = getFileEmoji(data.name);
            if (data.userEmail) recipientEmail.textContent = data.userEmail;

            downloadUrl = `/download?id=${encodeURIComponent(fileId)}&token=${encodeURIComponent(token)}`;
            showState(stateReady);
        } catch (err) {
            console.error('Init error:', err);
            showState(stateError);
            document.getElementById('errorDesc').textContent = 'Unable to connect to the gateway server. Please try again later.';
        }
    }

    // ── Download ──────────────────────────────────────────
    window.startDownload = async function () {
        if (!downloadUrl) return;

        btnDownload.disabled = true;
        btnText.textContent = 'Downloading…';
        progressContainer.classList.add('active');
        progressText.textContent = 'Connecting to secure server…';

        try {
            const res = await fetch(downloadUrl);

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || 'Download failed');
            }

            const contentLength = res.headers.get('Content-Length');
            const total = contentLength ? parseInt(contentLength, 10) : 0;
            const reader = res.body.getReader();
            const chunks = [];
            let received = 0;

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(value);
                received += value.length;

                if (total) {
                    const pct = Math.round((received / total) * 100);
                    progressFill.style.width = pct + '%';
                    progressText.textContent = `${formatBytes(received)} of ${formatBytes(total)} (${pct}%)`;
                } else {
                    progressText.textContent = `Downloaded ${formatBytes(received)}…`;
                }
            }

            // Create blob and trigger download
            const contentDisposition = res.headers.get('Content-Disposition') || '';
            let downloadName = 'download';
            const match = contentDisposition.match(/filename="?(.+?)"?$/);
            if (match) downloadName = match[1];

            const blob = new Blob(chunks);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = downloadName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            // Show success
            progressFill.style.width = '100%';
            progressText.textContent = 'Download complete!';
            setTimeout(() => showState(stateSuccess), 1200);
        } catch (err) {
            console.error('Download error:', err);
            progressContainer.classList.remove('active');
            btnDownload.disabled = false;
            btnText.textContent = 'Retry Download';
            showState(stateError);
            document.getElementById('errorDesc').textContent = err.message || 'Download failed. Please try again.';
        }
    };

    // ── Boot ──────────────────────────────────────────────
    init();
})();
