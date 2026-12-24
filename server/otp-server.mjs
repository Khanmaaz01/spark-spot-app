import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Load .env manually so no extra dotenv dependency is needed
const envPath = path.join(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^"(.*)"$/, '$1');
    if (!process.env[key]) process.env[key] = val;
  }
}

const PORT = Number(process.env.PORT || process.env.OTP_PORT || 3001);
const FIREBASE_DB_URL = (
  process.env.EXPO_PUBLIC_FIREBASE_DB_URL ||
  'https://sparkspot-59a2f-default-rtdb.firebaseio.com'
)
  .trim()
  .replace(/\/+$/, '');
const DB_PATH = path.join(process.cwd(), 'server', 'users-db.json');
const CONFIG_PATH = path.join(process.cwd(), 'server', 'app-config.json');
const SHOP_CATALOG_PATH = path.join(process.cwd(), 'server', 'shop-catalog.json');
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'sparkspotstudios@gmail.com').trim().toLowerCase();
const ADMIN_PASSWORD =
  process.env.ADMIN_PASSWORD ||
  (() => {
    const generated = crypto.randomBytes(12).toString('hex');
    console.warn(`[otp-server] ADMIN_PASSWORD not set in .env; generated ephemeral password: ${generated}`);
    return generated;
  })();
const adminSessions = new Map();

function requireAdmin(req, res, reqUrl) {
  const headerToken = req.headers['x-admin-token'];
  const queryToken = reqUrl.searchParams.get('token');
  const token = String(headerToken || queryToken || '').trim();
  const sess = token ? adminSessions.get(token) : null;
  if (!sess || Date.now() > sess.expiresAt || sess.role !== 'admin') {
    if (token) adminSessions.delete(token);
    sendJson(res, 401, { ok: false, error: 'Admin authentication required.' });
    return null;
  }
  return sess;
}

const DEFAULT_APP_CONFIG = {
  adsEnabled: true,
  bannerAdsEnabled: true,
  interstitialEveryNStages: 3,
  rewardedAdsEnabled: true,
  rewardedAdHints: 1,
  rewardedAdCoins: 25,
  blockHoldEnabled: true,
  blockFreeHolds: 2,
  blockAdHoldBonus: 1,
  admobAndroidBannerId: 'ca-app-pub-7697504004512082/1707717656',
  admobIosBannerId: 'ca-app-pub-3940256099942544/2934735716',
  admobInterstitialId: 'ca-app-pub-7697504004512082/5347579765',
  admobRewardedId: 'ca-app-pub-7697504004512082/7876017673',
  announcementText: '',
  maintenanceMode: false,
  latestVersion: '1.0.0',
  androidVersion: '1.0.0',
  iosVersion: '1.0.0',
  estimatedEcpmUsd: 3.5,
  monthlyTargetInr: 0,
  updatedAt: new Date().toISOString(),
};

const auditLogs = [];
function pushAudit(action, detail) {
  auditLogs.unshift({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    action,
    detail,
    at: new Date().toISOString(),
  });
  if (auditLogs.length > 60) auditLogs.length = 60;
}

function loadAppConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return { ...DEFAULT_APP_CONFIG, ...JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) };
    }
  } catch (err) {
    console.warn('Failed to read app-config.json:', err);
  }
  return { ...DEFAULT_APP_CONFIG };
}

function writeJsonAtomic(filePath, data) {
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function saveAppConfig(cfg) {
  const merged = { ...DEFAULT_APP_CONFIG, ...cfg, updatedAt: new Date().toISOString() };
  writeJsonAtomic(CONFIG_PATH, merged);
  return merged;
}

const DEFAULT_SHOP_CATALOG = [
  // Avatars
  { id: 'avatar_shield', category: 'avatars', title: 'Guardian Avatar', desc: 'Emerald protector badge', starCost: 3000, icon: 'shield-checkmark', bg: '#1B5E20', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_bonfire', category: 'avatars', title: 'Dragon Avatar', desc: 'Blazing dragon flame crest', starCost: 4500, icon: 'bonfire', bg: '#BF360C', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_sparkles', category: 'avatars', title: 'Mystic Avatar', desc: 'Glowing arcane aura', starCost: 5000, icon: 'sparkles', bg: '#7B1FA2', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_skull', category: 'avatars', title: 'Phantom Avatar', desc: 'Dark obsidian skull crest', starCost: 6000, icon: 'skull', bg: '#263238', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_medal', category: 'avatars', title: 'Crown Avatar', desc: 'Champion gold medallion', starCost: 7000, icon: 'medal', bg: '#AD1457', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_prism', category: 'avatars', title: 'Prism Avatar', desc: 'Crystal light refraction', starCost: 8000, icon: 'prism', bg: '#00838F', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_eye', category: 'avatars', title: 'Cyber Eye Avatar', desc: 'All-seeing neon visor', starCost: 9000, icon: 'eye', bg: '#283593', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_controller', category: 'avatars', title: 'Pro Gamer Avatar', desc: 'Arcade champion emblem', starCost: 10000, icon: 'game-controller', bg: '#C62828', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_compass', category: 'avatars', title: 'Explorer Avatar', desc: 'Master puzzle navigator', starCost: 11000, icon: 'compass', bg: '#00695C', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_leaf', category: 'avatars', title: 'Emerald Avatar', desc: 'Mythic forest spirit', starCost: 12500, icon: 'leaf', bg: '#2E7D32', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_thunderstorm', category: 'avatars', title: 'Storm Avatar', desc: 'Thunderbolt strike badge', starCost: 14000, icon: 'thunderstorm', bg: '#37474F', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'avatar_ribbon', category: 'avatars', title: 'Royal Avatar', desc: 'Golden tournament crest', starCost: 15000, icon: 'ribbon', bg: '#B26A00', enabled: true, soldCount: 0, equippedCount: 0 },
  // Themes
  { id: 'theme_gold', category: 'themes', title: 'Royal Gold Theme', desc: '24k gold matchsticks & royal accents', starCost: 3500, icon: 'color-palette', bg: '#D4A359', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'theme_neon', category: 'themes', title: 'Neon Cyber Theme', desc: 'Glowing cyan & magenta cyber board', starCost: 3500, icon: 'color-palette', bg: '#7C3AED', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'theme_emerald', category: 'themes', title: 'Emerald Forest Theme', desc: 'Lush emerald woods &jade tiles', starCost: 3500, icon: 'color-palette', bg: '#15803D', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'theme_obsidian', category: 'themes', title: 'Obsidian Night Theme', desc: 'Sleek dark obsidian & crimson glow', starCost: 3500, icon: 'color-palette', bg: '#1E293B', enabled: true, soldCount: 0, equippedCount: 0 },
  // Hints
  { id: 'h1', category: 'hints', title: '1 Hint', desc: 'Usable across all 10 puzzle games', starCost: 100, icon: 'bulb', bg: '#F7C948', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'h5', category: 'hints', title: '5 Hints Pack', desc: 'Save 20% across all 10 games', starCost: 400, icon: 'bulb', bg: '#F7C948', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'h15', category: 'hints', title: '15 Hints Mega Pack', desc: 'Best value hint pack', starCost: 1000, icon: 'bulb', bg: '#F7C948', enabled: true, soldCount: 0, equippedCount: 0 },
  // Spark Person Skins
  { id: 'sparkskin_obsidian', category: 'sparkpersons', title: 'Royal Obsidian Hero', desc: 'Ebony & crimson Spark Person skin', starCost: 3500, icon: 'flame', bg: '#9E2A2B', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'sparkskin_emerald', category: 'sparkpersons', title: 'Emerald Neon Hero', desc: 'Bamboo & emerald Spark Person skin', starCost: 3500, icon: 'flame', bg: '#2E7D32', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'sparkskin_gold', category: 'sparkpersons', title: 'Midnight Gold Hero', desc: 'Brushed gold & sapphire Spark Person skin', starCost: 3500, icon: 'flame', bg: '#D4A359', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'sparkskin_sunset', category: 'sparkpersons', title: 'Sunset Amber Hero', desc: 'Warm copper & ember Spark Person skin', starCost: 3500, icon: 'flame', bg: '#EA580C', enabled: true, soldCount: 0, equippedCount: 0 },
  // Game Boosts & Cosmetics
  { id: 'match_plasma', category: 'matchstick', title: 'Plasma Flame Tips', desc: 'Blue & violet plasma matchstick tips', starCost: 2500, icon: 'flame', bg: '#7C3AED', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'match_carbon', category: 'matchstick', title: 'Carbon Matte Sticks', desc: 'Sleek matte-black carbon sticks', starCost: 2500, icon: 'bonfire', bg: '#1E293B', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'sort_crystal_tube', category: 'math', title: 'Crystal Glass Tubes', desc: 'Bevelled crystal tubes with glossy rim', starCost: 2500, icon: 'flask', bg: '#0284C7', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'sort_gold_cap', category: 'math', title: 'Royal Gold Caps', desc: 'Polished gold crown stoppers', starCost: 2500, icon: 'ribbon', bg: '#B45309', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'sort_bamboo_cap', category: 'math', title: 'Bamboo Cork Caps', desc: 'Handcrafted natural bamboo corks', starCost: 2500, icon: 'leaf', bg: '#15803D', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'sort_neon_flask', category: 'math', title: 'Neon Cyber Flasks', desc: 'Glowing neon tube rims & cyber caps', starCost: 2500, icon: 'color-wand', bg: '#9333EA', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'riddle_scroll', category: 'riddle', title: 'Vintage Parchment Scroll', desc: 'Classic gold-edged parchment cards', starCost: 2500, icon: 'document-text', bg: '#6A1B4D', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'riddle_lantern', category: 'riddle', title: 'Detective Lantern Glow', desc: 'Warm lantern highlight effect', starCost: 2500, icon: 'search', bg: '#B45309', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'block_gem', category: 'block', title: 'Gemstone 8×8 Blocks', desc: 'Faceted ruby & sapphire blocks', starCost: 2500, icon: 'diamond', bg: '#2E7D32', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'block_walnut', category: 'block', title: 'Walnut Craft Grid', desc: 'Rich walnut wood blocks & oak grid', starCost: 2500, icon: 'grid', bg: '#92400E', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'memory_royal', category: 'memory', title: 'Royal Crest Card Backs', desc: 'Gold-foiled royal crest card backs', starCost: 2500, icon: 'shield', bg: '#0077B6', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'memory_galaxy', category: 'memory', title: 'Starlight Nebula Backs', desc: 'Deep space nebula card backs', starCost: 2500, icon: 'sparkles', bg: '#4338CA', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'word_brass', category: 'word', title: 'Engraved Brass Tiles', desc: 'Polished brass & ivory letter tiles', starCost: 2500, icon: 'text', bg: '#B55400', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'word_neon', category: 'word', title: 'Neon Cyber Tiles', desc: 'Glowing cyan & magenta letter tiles', starCost: 2500, icon: 'flash', bg: '#0891B2', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'crush_laser', category: 'crush', title: 'Laser Beam Pipes', desc: 'Bright neon laser flow pipes', starCost: 2500, icon: 'git-commit', bg: '#E11D48', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'crush_orb', category: 'crush', title: 'Crystal Orb Dots', desc: '3D glossy crystal endpoint orbs', starCost: 2500, icon: 'radio-button-on', bg: '#7C3AED', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'jigsaw_museum', category: 'jigsaw', title: 'Gilded Museum Frame', desc: 'Ornate gold picture frame', starCost: 2500, icon: 'easel', bg: '#B45309', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'jigsaw_velvet', category: 'jigsaw', title: 'Velvet Tray & Snap Glow', desc: 'Soft velvet piece tray & golden snap', starCost: 2500, icon: 'extension-puzzle', bg: '#0077B6', enabled: true, soldCount: 0, equippedCount: 0 },
  { id: 'fireleap_rocket', category: 'fireleap', title: 'Golden Matchbox', desc: 'Glowing golden matchbox aura in Spark Finder', starCost: 2500, icon: 'eye', bg: '#D97706', enabled: true, soldCount: 0, equippedCount: 0 },
];

function loadShopCatalog() {
  try {
    if (fs.existsSync(SHOP_CATALOG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SHOP_CATALOG_PATH, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (err) {
    console.warn('Failed to read shop-catalog.json:', err);
  }
  writeJsonAtomic(SHOP_CATALOG_PATH, DEFAULT_SHOP_CATALOG);
  return DEFAULT_SHOP_CATALOG;
}

function saveShopCatalog(items) {
  writeJsonAtomic(SHOP_CATALOG_PATH, items);
  return items;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, key] = stored.split(':');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(hash, 'hex'));
}

function sanitizeUser(u) {
  const { passwordHash: _pw, ...safe } = u;
  return safe;
}

function loadUsersDb() {
  try {
    if (fs.existsSync(DB_PATH)) {
      return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    }
  } catch (err) {
    console.warn('Failed to read users-db.json:', err);
  }
  return [];
}

function saveUsersDb(users) {
  writeJsonAtomic(DB_PATH, users);
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-token',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

const ADMIN_HTML_PATH = path.join(process.cwd(), 'server', 'admin-panel.html');

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    return sendJson(res, 200, { ok: true });
  }

  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);

  if (req.method === 'GET' && reqUrl.pathname === '/health') {
    return sendJson(res, 200, { ok: true, service: 'sparkspot-admin', uptimeSec: Math.round(process.uptime()) });
  }

  if (req.method === 'GET' && reqUrl.pathname === '/admin') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(ADMIN_HTML_PATH, 'utf8'));
  }

  if (req.method === 'POST' && reqUrl.pathname === '/admin/login') {
    try {
      const { email, password } = await readBody(req);
      const lower = String(email || '').trim().toLowerCase();
      const pw = String(password || '');
      if (!lower || !pw) {
        return sendJson(res, 400, { ok: false, error: 'Email and password are required.' });
      }
      let adminUser = null;
      if (lower === ADMIN_EMAIL && pw === ADMIN_PASSWORD) {
        adminUser = { email: ADMIN_EMAIL, name: 'Administrator', role: 'admin' };
      } else {
        const users = loadUsersDb();
        const found = users.find((u) => String(u.email).toLowerCase() === lower);
        if (!found || !found.passwordHash || !verifyPassword(pw, found.passwordHash)) {
          return sendJson(res, 401, { ok: false, error: 'Invalid email or password.' });
        }
        if ((found.role || 'user') !== 'admin') {
          return sendJson(res, 403, { ok: false, error: 'Access denied: Admin role required.' });
        }
        adminUser = { email: found.email, name: found.name, role: 'admin' };
      }
      const token = crypto.randomBytes(24).toString('hex');
      adminSessions.set(token, { ...adminUser, expiresAt: Date.now() + 12 * 60 * 60 * 1000 });
      return sendJson(res, 200, { ok: true, token, admin: adminUser });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Login failed.' });
    }
  }

  if (req.method === 'GET' && reqUrl.pathname === '/app-config') {
    return sendJson(res, 200, {
      ok: true,
      config: { ...loadAppConfig(), shopCatalog: loadShopCatalog() },
    });
  }

  if (req.method === 'GET' && reqUrl.pathname === '/shop-catalog') {
    return sendJson(res, 200, { ok: true, items: loadShopCatalog() });
  }

  if (req.method === 'POST' && reqUrl.pathname === '/shop-event') {
    try {
      const { itemId, action } = await readBody(req);
      if (!itemId) return sendJson(res, 400, { ok: false, error: 'itemId is required' });
      const catalog = loadShopCatalog();
      const idx = catalog.findIndex((x) => x.id === String(itemId));
      if (idx >= 0) {
        const curr = catalog[idx];
        if (action === 'buy') curr.soldCount = (Number(curr.soldCount) || 0) + 1;
        if (action === 'equip') curr.equippedCount = (Number(curr.equippedCount) || 0) + 1;
        if (action === 'unequip') curr.equippedCount = Math.max(0, (Number(curr.equippedCount) || 0) - 1);
        curr.updatedAt = new Date().toISOString();
        saveShopCatalog(catalog);
      }
      return sendJson(res, 200, { ok: true });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid shop event' });
    }
  }

  if (req.method === 'GET' && reqUrl.pathname === '/admin/shop-items') {
    if (!requireAdmin(req, res, reqUrl)) return;
    return sendJson(res, 200, { ok: true, items: loadShopCatalog() });
  }

  if (req.method === 'POST' && reqUrl.pathname === '/admin/shop-items') {
    if (!requireAdmin(req, res, reqUrl)) return;
    try {
      const body = await readBody(req);
      const id = String(body.id || '').trim();
      const title = String(body.title || '').trim();
      if (!id || !title) {
        return sendJson(res, 400, { ok: false, error: 'Item id and title are required.' });
      }
      const catalog = loadShopCatalog();
      const idx = catalog.findIndex((x) => x.id === id);
      const itemRecord = {
        id,
        category: String(body.category || 'avatars').trim(),
        title,
        desc: String(body.desc || '').trim(),
        starCost: Math.max(0, Number(body.starCost ?? 2500)),
        icon: String(body.icon || 'star').trim(),
        bg: String(body.bg || '#D93829').trim(),
        enabled: body.enabled !== false,
        soldCount: Math.max(0, Number(body.soldCount ?? (idx >= 0 ? catalog[idx].soldCount : 0))),
        equippedCount: Math.max(0, Number(body.equippedCount ?? (idx >= 0 ? catalog[idx].equippedCount : 0))),
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) {
        catalog[idx] = { ...catalog[idx], ...itemRecord };
        pushAudit('SHOP_ITEM_UPDATED', `${id} (★${itemRecord.starCost}, equipped=${itemRecord.equippedCount})`);
      } else {
        catalog.unshift(itemRecord);
        pushAudit('SHOP_ITEM_CREATED', `${id} (★${itemRecord.starCost})`);
      }
      saveShopCatalog(catalog);
      return sendJson(res, 200, { ok: true, items: catalog, item: itemRecord });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Failed to save shop item.' });
    }
  }

  if (req.method === 'DELETE' && reqUrl.pathname === '/admin/shop-items') {
    if (!requireAdmin(req, res, reqUrl)) return;
    try {
      const id = reqUrl.searchParams.get('id');
      if (!id) return sendJson(res, 400, { ok: false, error: 'id is required' });
      const catalog = loadShopCatalog().filter((x) => x.id !== id);
      saveShopCatalog(catalog);
      pushAudit('SHOP_ITEM_DELETED', id);
      return sendJson(res, 200, { ok: true, items: catalog });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Failed to delete shop item.' });
    }
  }

  if (req.method === 'POST' && reqUrl.pathname === '/admin/config') {
    if (!requireAdmin(req, res, reqUrl)) return;
    try {
      const payload = await readBody(req);
      const saved = saveAppConfig(payload);
      pushAudit('CONFIG_UPDATED', `Ads=${saved.adsEnabled}, Maintenance=${saved.maintenanceMode}`);
      return sendJson(res, 200, { ok: true, config: saved });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid config' });
    }
  }

  if (req.method === 'GET' && reqUrl.pathname === '/admin/audit') {
    if (!requireAdmin(req, res, reqUrl)) return;
    return sendJson(res, 200, { ok: true, logs: auditLogs });
  }

  if (req.method === 'GET' && reqUrl.pathname === '/admin/export.csv') {
    if (!requireAdmin(req, res, reqUrl)) return;
    const users = loadUsersDb().map(sanitizeUser);
    const header = 'Name,Email,Phone,Age,Role,Verified,Coins,Hints,Cleared,UpdatedAt\n';
    const rows = users
      .map((u) =>
        [u.name, u.email, u.phone, u.age, u.role || 'user', u.emailVerified, u.coins, u.hintsRemaining, u.completedCount, u.updatedAt]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="players.csv"',
    });
    return res.end(header + rows);
  }

  if (req.method === 'GET' && reqUrl.pathname === '/admin/users') {
    if (!requireAdmin(req, res, reqUrl)) return;
    return sendJson(res, 200, { ok: true, users: loadUsersDb().map(sanitizeUser) });
  }

  if (req.method === 'POST' && reqUrl.pathname === '/admin/user/toggle-verify') {
    if (!requireAdmin(req, res, reqUrl)) return;
    try {
      const { email } = await readBody(req);
      const users = loadUsersDb();
      const idx = users.findIndex(
        (u) => String(u.email).toLowerCase() === String(email || '').toLowerCase()
      );
      if (idx === -1) return sendJson(res, 404, { ok: false, error: 'User not found' });
      users[idx].emailVerified = !users[idx].emailVerified;
      saveUsersDb(users);
      pushAudit('TOGGLE_VERIFY', `${email} -> ${users[idx].emailVerified ? 'Verified' : 'Unverified'}`);
      return sendJson(res, 200, { ok: true, user: sanitizeUser(users[idx]) });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid request' });
    }
  }

  if (req.method === 'POST' && reqUrl.pathname === '/admin/user/toggle-suspend') {
    if (!requireAdmin(req, res, reqUrl)) return;
    try {
      const { email } = await readBody(req);
      const users = loadUsersDb();
      const idx = users.findIndex(
        (u) => String(u.email).toLowerCase() === String(email || '').toLowerCase()
      );
      if (idx === -1) return sendJson(res, 404, { ok: false, error: 'User not found' });
      users[idx].suspended = !users[idx].suspended;
      saveUsersDb(users);
      pushAudit('TOGGLE_SUSPEND', `${email} -> ${users[idx].suspended ? 'Suspended' : 'Active'}`);
      return sendJson(res, 200, { ok: true, user: sanitizeUser(users[idx]) });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid request' });
    }
  }

  if (req.method === 'POST' && reqUrl.pathname === '/auth/register') {
    try {
      const { name, age, phone, email, password, coins, hintsRemaining, completedCount, modeLevels } =
        await readBody(req);
      if (!name || !email || !password) {
        return sendJson(res, 400, { ok: false, error: 'Name, email, and password are required.' });
      }
      const users = loadUsersDb();
      const lower = String(email).trim().toLowerCase();
      if (users.some((u) => String(u.email).toLowerCase() === lower)) {
        return sendJson(res, 400, { ok: false, error: 'Account already exists. Please login.' });
      }
      const record = {
        name: String(name).trim(),
        age: String(age || '').trim(),
        phone: String(phone || '').trim(),
        email: String(email).trim(),
        role: 'user',
        passwordHash: hashPassword(password),
        emailVerified: false,
        coins: coins ?? 100,
        hintsRemaining: hintsRemaining ?? 3,
        completedCount: completedCount ?? 0,
        modeLevels: modeLevels ?? { matchstick: 1, spark: 1, fireleap: 1, sparkjump: 1, sparkpattern: 1, sparkreflex: 1 },
        updatedAt: new Date().toISOString(),
      };
      users.push(record);
      saveUsersDb(users);

      return sendJson(res, 200, { ok: true, user: sanitizeUser(record) });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Registration failed.' });
    }
  }

  if (req.method === 'POST' && reqUrl.pathname === '/auth/login') {
    try {
      const { email, password } = await readBody(req);
      const users = loadUsersDb();
      const lower = String(email || '').trim().toLowerCase();
      const found = users.find((u) => String(u.email).toLowerCase() === lower);
      if (!found) {
        return sendJson(res, 404, { ok: false, error: 'No account found with this email.' });
      }
      if (found.passwordHash && !verifyPassword(password || '', found.passwordHash)) {
        return sendJson(res, 401, { ok: false, error: 'Incorrect password.' });
      }
      return sendJson(res, 200, { ok: true, user: sanitizeUser(found) });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Login failed.' });
    }
  }

  if (req.method === 'POST' && reqUrl.pathname === '/sync-user') {
    try {
      const payload = await readBody(req);
      if (!payload.email) {
        return sendJson(res, 400, { ok: false, error: 'Email required' });
      }
      const users = loadUsersDb();
      const idx = users.findIndex(
        (u) => String(u.email).toLowerCase() === String(payload.email).toLowerCase()
      );
      const record = {
        ...payload,
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) {
        users[idx] = { ...users[idx], ...record };
      } else {
        users.push(record);
      }
      saveUsersDb(users);
      return sendJson(res, 200, { ok: true });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid payload' });
    }
  }

  if (req.method === 'POST' && reqUrl.pathname === '/admin/grant') {
    if (!requireAdmin(req, res, reqUrl)) return;
    try {
      const { email, coins = 0, hints = 0 } = await readBody(req);
      const users = loadUsersDb();
      const idx = users.findIndex(
        (u) => String(u.email).toLowerCase() === String(email || '').toLowerCase()
      );
      if (idx === -1) return sendJson(res, 404, { ok: false, error: 'User not found' });
      users[idx].coins = Math.max(0, (users[idx].coins || 0) + Number(coins));
      users[idx].hintsRemaining = Math.max(0, (users[idx].hintsRemaining || 0) + Number(hints));
      saveUsersDb(users);
      pushAudit('GRANT_REWARD', `${email}: ${Number(coins) >= 0 ? '+' : ''}${coins} Stars, ${Number(hints) >= 0 ? '+' : ''}${hints} Hints`);
      return sendJson(res, 200, { ok: true, user: sanitizeUser(users[idx]) });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid request' });
    }
  }

  if (req.method === 'POST' && reqUrl.pathname === '/auth/delete-account') {
    try {
      const { email } = await readBody(req);
      const lower = String(email || '').trim().toLowerCase();
      if (!lower) {
        return sendJson(res, 400, { ok: false, error: 'Email is required.' });
      }
      const users = loadUsersDb().filter(
        (u) => String(u.email).toLowerCase() !== lower
      );
      saveUsersDb(users);
      pushAudit('SELF_DELETE_ACCOUNT', lower);
      return sendJson(res, 200, { ok: true, message: 'Account and synced data deleted.' });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid request.' });
    }
  }

  if (req.method === 'DELETE' && reqUrl.pathname === '/admin/users') {
    if (!requireAdmin(req, res, reqUrl)) return;
    const email = reqUrl.searchParams.get('email') || '';
    const users = loadUsersDb().filter(
      (u) => String(u.email).toLowerCase() !== email.toLowerCase()
    );
    saveUsersDb(users);
    pushAudit('DELETE_USER', email);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET' && reqUrl.pathname === '/admin/firebase-analytics') {
    if (!requireAdmin(req, res, reqUrl)) return;
    try {
      const [lbRes, tokensRes] = await Promise.all([
        fetch(`${FIREBASE_DB_URL}/leaderboard.json`),
        fetch(`${FIREBASE_DB_URL}/pushTokens.json`),
      ]);
      const lbData = lbRes.ok ? await lbRes.json() : null;
      const tokensData = tokensRes.ok ? await tokensRes.json() : null;
      const entries = lbData && typeof lbData === 'object' ? Object.values(lbData).filter(Boolean) : [];
      const registeredDevices =
        tokensData && typeof tokensData === 'object' ? Object.keys(tokensData).length : 0;

      const GAME_MODES = [
        ['matchstick', 'Spark Match'],
        ['spark', 'Spark Focus'],
        ['fireleap', 'Spark Finder'],
        ['sparkjump', 'Spark Spotter'],
        ['sparkpattern', 'Spark Pattern'],
        ['sparkreflex', 'Spark Reflex'],
      ];

      const now = Date.now();
      const dayAgo = now - 24 * 60 * 60 * 1000;
      let activeLast24h = 0;
      let totalSessions = 0;
      let totalPlaySeconds = 0;
      let totalCleared = 0;
      let totalStars = 0;
      const platforms = { android: 0, ios: 0, web: 0, other: 0 };

      const modeMap = {};
      for (const [key, label] of GAME_MODES) {
        modeMap[key] = { key, label, playersPlayed: 0, totalCleared: 0, totalScore: 0, sumLevel: 0, maxLevel: 1 };
      }

      const players = entries.map((e) => {
        const allStats = (e.modes && e.modes.all) || { cleared: 0, score: 0, level: 1 };
        const cleared = Number(allStats.cleared || 0);
        const score = Number(allStats.score || 0);
        const playSec = Number(e.totalPlaySeconds || 0);
        const sessions = Number(e.sessionsCount || 1);
        const coins = Number(e.coins || 0);
        const updatedAt = Number(e.updatedAt || 0);
        const plat = String(e.platform || 'other').toLowerCase();

        if (updatedAt >= dayAgo) activeLast24h += 1;
        totalSessions += sessions;
        totalPlaySeconds += playSec;
        totalCleared += cleared;
        totalStars += coins;
        if (plat === 'android' || plat === 'ios' || plat === 'web') platforms[plat] += 1;
        else platforms.other += 1;

        for (const [key] of GAME_MODES) {
          const ms = (e.modes && e.modes[key]) || { cleared: 0, score: 0, level: 1 };
          const mc = Number(ms.cleared || 0);
          const msc = Number(ms.score || 0);
          const ml = Number(ms.level || 1);
          if (mc > 0 || ml > 1) modeMap[key].playersPlayed += 1;
          modeMap[key].totalCleared += mc;
          modeMap[key].totalScore += msc;
          modeMap[key].sumLevel += ml;
          if (ml > modeMap[key].maxLevel) modeMap[key].maxLevel = ml;
        }

        return {
          id: e.id || '',
          name: e.name || 'Player',
          avatarId: e.avatarId || 'flame',
          platform: plat,
          coins,
          hintsRemaining: Number(e.hintsRemaining || 0),
          cleared,
          score,
          level: Number(allStats.level || 1),
          totalPlaySeconds: playSec,
          sessionsCount: sessions,
          updatedAt,
          modes: e.modes || {},
        };
      });

      players.sort((a, b) => b.score - a.score || b.cleared - a.cleared);
      const count = entries.length;
      const modeStats = GAME_MODES.map(([key]) => {
        const m = modeMap[key];
        return {
          key: m.key,
          label: m.label,
          playersPlayed: m.playersPlayed,
          totalCleared: m.totalCleared,
          totalScore: m.totalScore,
          avgLevel: count ? Number((m.sumLevel / count).toFixed(1)) : 1,
          maxLevel: m.maxLevel,
        };
      });

      return sendJson(res, 200, {
        ok: true,
        summary: {
          totalPlayers: count,
          activeLast24h,
          totalSessions,
          totalPlaySeconds,
          totalCleared,
          totalStars,
          registeredDevices,
          platforms,
        },
        modeStats,
        players,
      });
    } catch {
      return sendJson(res, 500, { ok: false, error: 'Failed to load Firebase analytics.' });
    }
  }

  if (req.method === 'DELETE' && reqUrl.pathname === '/admin/firebase-player') {
    if (!requireAdmin(req, res, reqUrl)) return;
    const id = reqUrl.searchParams.get('id') || '';
    if (!id) return sendJson(res, 400, { ok: false, error: 'Player id is required.' });
    try {
      const fbRes = await fetch(`${FIREBASE_DB_URL}/leaderboard/${encodeURIComponent(id)}.json`, {
        method: 'DELETE',
      });
      if (!fbRes.ok) {
        return sendJson(res, 502, { ok: false, error: 'Firebase rejected delete.' });
      }
      pushAudit('DELETE_FIREBASE_PLAYER', id);
      return sendJson(res, 200, { ok: true });
    } catch {
      return sendJson(res, 500, { ok: false, error: 'Failed to delete Firebase player.' });
    }
  }

  if (req.method === 'GET' && reqUrl.pathname === '/admin/notifications') {
    if (!requireAdmin(req, res, reqUrl)) return;
    try {
      const [cfgRes, tokensRes] = await Promise.all([
        fetch(`${FIREBASE_DB_URL}/notificationConfig.json`),
        fetch(`${FIREBASE_DB_URL}/pushTokens.json`),
      ]);
      const cfg = cfgRes.ok ? await cfgRes.json() : null;
      const tokens = tokensRes.ok ? await tokensRes.json() : null;
      const deviceCount = tokens && typeof tokens === 'object' ? Object.keys(tokens).length : 0;
      return sendJson(res, 200, {
        ok: true,
        config: {
          enabled: cfg?.enabled !== false,
          title: cfg?.title || '🔥 Spark Spot',
          body: cfg?.body || 'Your Daily Free Gift & 10 Brain Games are waiting! Keep your streak alive!',
          hour: typeof cfg?.hour === 'number' ? cfg.hour : 19,
          minute: typeof cfg?.minute === 'number' ? cfg.minute : 0,
        },
        deviceCount,
      });
    } catch {
      return sendJson(res, 500, { ok: false, error: 'Failed to load Firebase notification settings.' });
    }
  }

  if (req.method === 'POST' && reqUrl.pathname === '/admin/notifications/config') {
    if (!requireAdmin(req, res, reqUrl)) return;
    try {
      const body = await readBody(req);
      const payload = {
        enabled: body.enabled !== false,
        title: String(body.title || '🔥 Spark Spot').trim(),
        body: String(body.body || 'Your Daily Free Gift & 10 Brain Games are waiting!').trim(),
        hour: Math.max(0, Math.min(23, Number(body.hour ?? 19))),
        minute: Math.max(0, Math.min(59, Number(body.minute ?? 0))),
        updatedAt: Date.now(),
      };
      const fbRes = await fetch(`${FIREBASE_DB_URL}/notificationConfig.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!fbRes.ok) {
        return sendJson(res, 502, { ok: false, error: 'Firebase rejected write (check Realtime DB rules).' });
      }
      pushAudit('SAVE_NOTIFICATION_CONFIG', `${payload.hour}:${String(payload.minute).padStart(2, '0')} (${payload.enabled ? 'ON' : 'OFF'})`);
      return sendJson(res, 200, { ok: true, config: payload });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Failed to update notification config.' });
    }
  }

  if (req.method === 'POST' && reqUrl.pathname === '/admin/notifications/send') {
    if (!requireAdmin(req, res, reqUrl)) return;
    try {
      const { title, body } = await readBody(req);
      const cleanTitle = String(title || '').trim();
      const cleanBody = String(body || '').trim();
      if (!cleanTitle || !cleanBody) {
        return sendJson(res, 400, { ok: false, error: 'Notification title and message are required.' });
      }
      const tokensRes = await fetch(`${FIREBASE_DB_URL}/pushTokens.json`);
      const tokensMap = tokensRes.ok ? await tokensRes.json() : null;
      const allTokens = tokensMap && typeof tokensMap === 'object'
        ? Object.values(tokensMap)
            .map((t) => (t && typeof t.token === 'string' ? t.token : null))
            .filter(Boolean)
        : [];
      if (allTokens.length === 0) {
        return sendJson(res, 400, { ok: false, error: 'No registered mobile devices in Firebase /pushTokens yet.' });
      }
      let sentCount = 0;
      for (let i = 0; i < allTokens.length; i += 100) {
        const chunk = allTokens.slice(i, i + 100).map((to) => ({
          to,
          sound: 'default',
          title: cleanTitle,
          body: cleanBody,
        }));
        const expoRes = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(chunk),
        });
        if (expoRes.ok) sentCount += chunk.length;
      }
      pushAudit('SEND_PUSH', `"${cleanTitle}" -> ${sentCount} device(s)`);
      return sendJson(res, 200, { ok: true, sentCount, totalDevices: allTokens.length });
    } catch {
      return sendJson(res, 500, { ok: false, error: 'Failed to send push notifications.' });
    }
  }

  return sendJson(res, 404, { ok: false, error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`Admin & App-Config Server running on http://localhost:${PORT}`);
  console.log(`Admin Panel: http://localhost:${PORT}/admin`);
});
