// Local dev: vite proxies /api -> http://localhost:8787 (see vite.config.js)
// Prod: hit the deployed Worker (CORS allows *.pages.dev)
// play.meeranlogy.com: its Worker forwards /api to playglow-api (service binding).
const BASE = location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname === 'play.meeranlogy.com'
  ? '/api'
  : 'https://playglow-api.khalidgraphy.workers.dev/api';

export const API = {
  async getRound(altCount = 5) {
    const r = await fetch(`${BASE}/round?alts=${altCount}`);
    if (!r.ok) throw new Error('round fetch failed: ' + r.status);
    return r.json();
  },

  async getLetters(lang = 'en') {
    const r = await fetch(`${BASE}/letters?lang=${lang}`);
    if (!r.ok) throw new Error('letters fetch failed: ' + r.status);
    return r.json();
  },

  async getByLetter(letter, lang = 'en', limit = 3) {
    const r = await fetch(`${BASE}/by-letter?letter=${encodeURIComponent(letter)}&lang=${lang}&limit=${limit}`);
    if (!r.ok) throw new Error('by-letter fetch failed: ' + r.status);
    return r.json();
  },

  async health() {
    try { const r = await fetch(`${BASE}/health`); return r.ok ? r.json() : null; }
    catch { return null; }
  },

  // ---- Parent account (email OTP) ----
  async requestOtp(email) {
    const r = await fetch(`${BASE}/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'request_failed');
    return data;
  },

  async verifyOtp(email, code) {
    const r = await fetch(`${BASE}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'verify_failed');
    return data; // { ok, token, email }
  },

  async me(token) {
    const r = await fetch(`${BASE}/auth/me`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return r.ok ? r.json() : null;
  },

  async logout(token) {
    try {
      await fetch(`${BASE}/auth/logout`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
    } catch { /* best-effort */ }
  }
};
