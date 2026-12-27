/* ─────────────────────────────────────────────────────────────
   SPEEDLIMIT GPS — CENTRALIZED BILLBOARD AD SERVER (Render.com)
   Zero-dependency Node.js server: раздаёт рекламные бигборды на все
   установленные Android APK, фильтрует по гео-радиусу и лимиту показов,
   принимает статистику показов со всех смартфонов и отдаёт Веб-Админку.
───────────────────────────────────────────────────────────── */

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const crypto = require('crypto');

const PORT = process.env.PORT || 3080;
const ENV_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const DEFAULT_FALLBACK_HASH = crypto.createHash('sha256').update('sl_salt_v2::outrun2026').digest('hex');
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'ads_db.json');
const ADMIN_HTML_FILE = path.join(__dirname, 'admin.html');

function hashPass(pwd) {
  return crypto.createHash('sha256').update('sl_salt_v2::' + String(pwd || '')).digest('hex');
}

const DEFAULT_SVG_BANNER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 130"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#14082e"/><stop offset="60%" stop-color="#6d1b7b"/><stop offset="100%" stop-color="#ff4d6d"/></linearGradient></defs><rect width="240" height="130" fill="url(#g)"/><circle cx="120" cy="76" r="38" fill="#fde047"/><rect y="94" width="240" height="36" fill="#090418"/><text x="120" y="52" fill="#00e5ff" font-family="monospace" font-weight="900" font-size="20" text-anchor="middle">OUTRUN ADS</text><text x="120" y="116" fill="#fde047" font-family="monospace" font-weight="900" font-size="13" text-anchor="middle">CLOUD LIVE • RENDER</text></svg>'
);

const DEFAULT_DB = {
  settings: {
    enabled: true,
    maxInFrame: 2,
    rotationSec: 20,
    currency: '€',
    updatedAt: Date.now(),
  },
  campaigns: [
    {
      id: 'ad_outrun_welcome',
      brand: 'OUTRUN CLOUD',
      title: 'РЕКЛАМА НА БИГБОРДАХ • RENDER LIVE',
      imageUrl: DEFAULT_SVG_BANNER,
      accentColor: '#e879f9',
      weight: 40,
      cooldownSec: 25,
      maxPerSession: 40,
      maxTotalImpressions: 0, // 0 = без общего лимита
      cpm: 4.5,
      enabled: true,
      expiresAt: null,
      targetCity: '',
      targetLat: null,
      targetLon: null,
      targetRadiusKm: 0,
      totalImpressions: 0,
      uniqueDevices: [],
      dailyImpressions: {},
      createdAt: Date.now(),
    }
  ],
};

function loadDb() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        authHash: parsed.authHash || null,
        settings: { ...DEFAULT_DB.settings, ...(parsed.settings || {}) },
        campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : DEFAULT_DB.campaigns,
      };
    }
  } catch (err) {
    console.error('DB load error:', err.message);
  }
  return JSON.parse(JSON.stringify(DEFAULT_DB));
}

let db = loadDb();
let saveTimer = null;

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
    } catch (err) {
      console.error('DB save error:', err.message);
    }
  }, 500);
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-key',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const str = Buffer.concat(chunks).toString('utf8');
        resolve(str ? JSON.parse(str) : {});
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

// Защита от перебора пароля (блокировка IP на 60 сек после 6 неверных попыток)
const failedAttempts = new Map();

function checkAdmin(req, res) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'ip').split(',')[0].trim();
  const now = Date.now();
  const rec = failedAttempts.get(ip);
  if (rec && rec.blockedUntil > now) {
    const waitSec = Math.ceil((rec.blockedUntil - now) / 1000);
    sendJson(res, 429, { error: `Слишком много попыток. Подождите ${waitSec} сек.` });
    return false;
  }

  const key = String(req.headers['x-admin-key'] || '').trim();
  if (!key) {
    sendJson(res, 401, { error: 'Введите пароль администратора' });
    return false;
  }

  let ok = false;
  if (db.authHash) {
    ok = (hashPass(key) === db.authHash);
  } else if (ENV_ADMIN_PASSWORD) {
    ok = (key === ENV_ADMIN_PASSWORD);
  } else {
    ok = (hashPass(key) === DEFAULT_FALLBACK_HASH);
  }

  if (!ok) {
    const count = (rec ? rec.count : 0) + 1;
    failedAttempts.set(ip, {
      count,
      blockedUntil: count >= 6 ? now + 60000 : 0,
    });
    sendJson(res, 401, { error: 'Неверный пароль администратора' });
    return false;
  }

  failedAttempts.delete(ip);
  return true;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-admin-key',
    });
    return res.end();
  }

  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // 1. Healthcheck для Render.com и UptimeRobot
  if (pathname === '/health') {
    return sendJson(res, 200, { ok: true, service: 'speedlimit-ad-server', time: Date.now(), campaigns: db.campaigns.length });
  }

  // 2. Веб-интерфейс админки (открывается в браузере)
  if (req.method === 'GET' && (pathname === '/' || pathname === '/admin')) {
    try {
      const html = fs.readFileSync(ADMIN_HTML_FILE, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    } catch (e) {
      return sendJson(res, 500, { error: 'admin.html not found' });
    }
  }

  // 3. ПУБЛИЧНЫЙ API ДЛЯ ВСЕХ СМАРТФОНОВ: получение активных бигбордов
  if (req.method === 'GET' && pathname === '/api/campaigns') {
    const lat = parseFloat(parsedUrl.query.lat);
    const lon = parseFloat(parsedUrl.query.lon);
    const hasGeo = !isNaN(lat) && !isNaN(lon);
    const now = Date.now();

    const active = db.campaigns
      .filter(c => {
        if (!c.enabled) return false;
        if (c.expiresAt && now > new Date(c.expiresAt).getTime()) return false;
        if (c.maxTotalImpressions > 0 && (c.totalImpressions || 0) >= c.maxTotalImpressions) return false;
        if (c.targetRadiusKm > 0 && c.targetLat != null && c.targetLon != null) {
          if (!hasGeo) return false;
          const dKm = haversineKm(lat, lon, c.targetLat, c.targetLon);
          if (dKm > c.targetRadiusKm) return false;
        }
        return true;
      })
      .map(c => ({
        id: c.id,
        brand: c.brand,
        title: c.title,
        imageUrl: c.imageUrl,
        accentColor: c.accentColor || '#00e5ff',
        weight: c.weight || 30,
        cooldownSec: c.cooldownSec || 25,
        maxPerSession: c.maxPerSession || 40,
        cpm: c.cpm || 0,
      }));

    return sendJson(res, 200, {
      settings: db.settings,
      campaigns: active,
      serverTime: now,
    });
  }

  // 4. ПУБЛИЧНЫЙ API ДЛЯ ВСЕХ СМАРТФОНОВ: приём пакетов реальных показов
  if (req.method === 'POST' && pathname === '/api/impressions') {
    try {
      const body = await readJsonBody(req, 128 * 1024);
      const counts = body.counts || {};
      const deviceId = String(body.deviceId || 'anon').slice(0, 64);
      const dayKey = new Date().toISOString().slice(0, 10);
      let updated = 0;

      for (const [campId, rawCnt] of Object.entries(counts)) {
        const cnt = Math.max(0, Math.min(500, parseInt(rawCnt, 10) || 0));
        if (cnt <= 0) continue;
        const camp = db.campaigns.find(c => c.id === campId);
        if (camp) {
          camp.totalImpressions = (camp.totalImpressions || 0) + cnt;
          if (!camp.dailyImpressions) camp.dailyImpressions = {};
          camp.dailyImpressions[dayKey] = (camp.dailyImpressions[dayKey] || 0) + cnt;
          if (!Array.isArray(camp.uniqueDevices)) camp.uniqueDevices = [];
          if (!camp.uniqueDevices.includes(deviceId) && camp.uniqueDevices.length < 50000) {
            camp.uniqueDevices.push(deviceId);
          }
          camp.lastImpressionAt = Date.now();
          updated += cnt;
        }
      }

      if (updated > 0) scheduleSave();
      return sendJson(res, 200, { ok: true, recorded: updated });
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
  }

  // ─── ЗАЩИЩЁННЫЕ МАРШРУТЫ АДМИНКИ ──────────────────────────────
  if (pathname.startsWith('/api/admin')) {
    if (!checkAdmin(req, res)) return;

    if (req.method === 'GET' && pathname === '/api/admin/state') {
      const enriched = db.campaigns.map(c => ({
        ...c,
        uniqueDriversCount: Array.isArray(c.uniqueDevices) ? c.uniqueDevices.length : 0,
        uniqueDevices: undefined, // не перегружаем ответ списком ID
      }));
      return sendJson(res, 200, { settings: db.settings, campaigns: enriched });
    }

    if (req.method === 'POST' && pathname === '/api/admin/settings') {
      try {
        const b = await readJsonBody(req);
        db.settings = {
          ...db.settings,
          enabled: b.enabled != null ? Boolean(b.enabled) : db.settings.enabled,
          maxInFrame: Math.max(1, Math.min(3, parseInt(b.maxInFrame, 10) || 2)),
          rotationSec: Math.max(8, Math.min(300, parseInt(b.rotationSec, 10) || 20)),
          currency: String(b.currency || db.settings.currency || '€').slice(0, 4),
          updatedAt: Date.now(),
        };
        scheduleSave();
        return sendJson(res, 200, { ok: true, settings: db.settings });
      } catch (e) {
        return sendJson(res, 400, { error: e.message });
      }
    }

    if (req.method === 'POST' && pathname === '/api/admin/campaigns') {
      try {
        const b = await readJsonBody(req);
        const item = {
          id: 'ad_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
          brand: String(b.brand || 'SPONSOR').trim().toUpperCase().slice(0, 32),
          title: String(b.title || 'Спецпредложение').trim().slice(0, 80),
          imageUrl: String(b.imageUrl || '').trim(),
          accentColor: String(b.accentColor || '#00e5ff'),
          weight: Math.max(1, Math.min(100, Number(b.weight) || 30)),
          cooldownSec: Math.max(5, Number(b.cooldownSec) || 25),
          maxPerSession: Math.max(0, Number(b.maxPerSession) || 40),
          maxTotalImpressions: Math.max(0, Number(b.maxTotalImpressions) || 0),
          cpm: Math.max(0, Number(b.cpm) || 5),
          enabled: true,
          expiresAt: b.expiresAt || null,
          targetCity: String(b.targetCity || '').trim(),
          targetLat: b.targetLat != null && b.targetLat !== '' ? Number(b.targetLat) : null,
          targetLon: b.targetLon != null && b.targetLon !== '' ? Number(b.targetLon) : null,
          targetRadiusKm: Math.max(0, Number(b.targetRadiusKm) || 0),
          totalImpressions: 0,
          uniqueDevices: [],
          dailyImpressions: {},
          createdAt: Date.now(),
        };
        db.campaigns.unshift(item);
        scheduleSave();
        return sendJson(res, 201, { ok: true, campaign: item });
      } catch (e) {
        return sendJson(res, 400, { error: e.message });
      }
    }

    const matchId = pathname.match(/^\/api\/admin\/campaigns\/([^/]+)$/);
    if (matchId) {
      const id = decodeURIComponent(matchId[1]);
      const camp = db.campaigns.find(c => c.id === id);
      if (!camp) return sendJson(res, 404, { error: 'Кампания не найдена' });

      if (req.method === 'PATCH') {
        try {
          const b = await readJsonBody(req);
          if (b.enabled != null) camp.enabled = Boolean(b.enabled);
          if (b.resetStats) {
            camp.totalImpressions = 0;
            camp.uniqueDevices = [];
            camp.dailyImpressions = {};
          }
          if (b.brand != null) camp.brand = String(b.brand).trim().toUpperCase();
          if (b.title != null) camp.title = String(b.title).trim();
          if (b.weight != null) camp.weight = Math.max(1, Math.min(100, Number(b.weight) || 30));
          if (b.maxTotalImpressions != null) camp.maxTotalImpressions = Math.max(0, Number(b.maxTotalImpressions) || 0);
          scheduleSave();
          return sendJson(res, 200, { ok: true, campaign: camp });
        } catch (e) {
          return sendJson(res, 400, { error: e.message });
        }
      }

      if (req.method === 'DELETE') {
        db.campaigns = db.campaigns.filter(c => c.id !== id);
        scheduleSave();
        return sendJson(res, 200, { ok: true });
      }
    }

    if (req.method === 'POST' && pathname === '/api/admin/password') {
      try {
        const b = await readJsonBody(req);
        const newPass = String(b.newPassword || '').trim();
        if (newPass.length < 6) {
          return sendJson(res, 400, { error: 'Новый пароль должен содержать минимум 6 символов' });
        }
        db.authHash = hashPass(newPass);
        scheduleSave();
        return sendJson(res, 200, { ok: true });
      } catch (e) {
        return sendJson(res, 400, { error: e.message });
      }
    }

    if (req.method === 'POST' && pathname === '/api/admin/import') {
      try {
        const b = await readJsonBody(req);
        if (Array.isArray(b.campaigns)) {
          db.campaigns = b.campaigns;
          if (b.settings) db.settings = { ...db.settings, ...b.settings };
          scheduleSave();
          return sendJson(res, 200, { ok: true, count: db.campaigns.length });
        }
        return sendJson(res, 400, { error: 'Неверный формат JSON бэкапа' });
      } catch (e) {
        return sendJson(res, 400, { error: e.message });
      }
    }
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`🚀 SpeedLimit Billboard Ad Server запущен: http://localhost:${PORT}/admin`);
});
