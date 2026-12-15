import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { Request, Response, NextFunction } from 'express';
import compression from 'compression';
import helmet from 'helmet';
import { loadConfig, saveConfig } from './configStore';
import { handleCachedRpc } from './rpcProxy';
import { GroveRuntimeEngine } from './groveEngine';

const app = express();
const PORT = Number(process.env.PORT || 3088);
const HOST = process.env.HOST || '127.0.0.1';
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const SERVER_DIR = path.resolve(process.cwd(), 'server');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'grovia-grove-2026';
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(24).toString('hex');
const COOKIE_NAME = 'grovia_admin_sess';

const engine = new GroveRuntimeEngine();

app.use(compression());
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  })
);
app.use(express.json({ limit: '64kb' }));

function signSession(val: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(val).digest('hex');
  return `${val}.${sig}`;
}

function isAdminAuthed(req: Request): boolean {
  const raw = req.headers.cookie || '';
  const match = raw
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE_NAME}=`));
  if (!match) return false;
  const token = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
  const [val, sig] = token.split('.');
  if (!val || !sig) return false;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(val).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!isAdminAuthed(req)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

function setNoCache(res: Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

// Health check stays 200 OK in EVERY mode (LIVE / MAINTENANCE / DEVELOPMENT)
app.get('/api/health', (_req, res) => {
  const cfg = loadConfig();
  res.json({
    ok: true,
    service: 'grovia-web',
    siteMode: cfg.siteMode,
    concierge: process.env.POOL_BASE_URL && process.env.POOL_API_KEY ? 'live' : 'degraded',
    timestamp: new Date().toISOString()
  });
});

// Admin v2.1 routes — ALWAYS reachable regardless of siteMode, strictly no-cache
app.get('/admin', (_req, res) => {
  setNoCache(res);
  res.sendFile(path.join(SERVER_DIR, 'admin.html'));
});

app.get('/admin-app.js', (_req, res) => {
  setNoCache(res);
  res.type('application/javascript');
  res.sendFile(path.join(PUBLIC_DIR, 'admin-app.js'));
});

app.post('/api/admin/login', (req, res) => {
  setNoCache(res);
  const pwd = String(req.body?.password || '');
  if (pwd !== ADMIN_PASSWORD) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }
  const token = signSession(`admin:${Date.now()}`);
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`
  );
  res.json({ ok: true });
});

app.post('/api/admin/logout', (_req, res) => {
  setNoCache(res);
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
  res.json({ ok: true });
});

app.get('/api/admin/config', requireAdmin, (_req, res) => {
  setNoCache(res);
  res.json(loadConfig());
});

app.post('/api/admin/config', requireAdmin, (req, res) => {
  setNoCache(res);
  const current = loadConfig();
  const saved = saveConfig({
    ...current,
    siteMode: req.body?.siteMode ?? current.siteMode,
    statusMessage: req.body?.statusMessage ?? current.statusMessage,
    ticker: req.body?.ticker ?? current.ticker,
    contractAddress: req.body?.contractAddress ?? current.contractAddress,
    socials: {
      xUrl: req.body?.socials?.xUrl !== undefined ? req.body.socials.xUrl : current.socials.xUrl,
      githubUrl: req.body?.socials?.githubUrl !== undefined ? req.body.socials.githubUrl : current.socials.githubUrl,
      telegramUrl: req.body?.socials?.telegramUrl !== undefined ? req.body.socials.telegramUrl : current.socials.telegramUrl
    }
  });
  res.json(saved);
});

// Static fonts stay available for branded maintenance screen
app.use('/fonts', express.static(path.join(DIST_DIR, 'fonts'), { maxAge: '7d' }));

// Maintenance Mode Gate: blocks all public routes with 503 branded GROVIA gate
app.use((req, res, next) => {
  const cfg = loadConfig();
  if (cfg.siteMode === 'MAINTENANCE') {
    if (req.path.startsWith('/api/')) {
      res.status(503).json({
        error: 'GROVIA is currently in maintenance mode.',
        siteMode: 'MAINTENANCE',
        statusMessage: cfg.statusMessage
      });
      return;
    }
    const maintPath = fs.existsSync(path.join(DIST_DIR, 'maintenance.html'))
      ? path.join(DIST_DIR, 'maintenance.html')
      : path.resolve(process.cwd(), 'maintenance.html');
    const html = fs
      .readFileSync(maintPath, 'utf8')
      .replace('{{MAINTENANCE_MESSAGE}}', escapeHtml(cfg.statusMessage || 'Scheduled maintenance is in progress.'));
    res.status(503).type('text/html').send(html);
    return;
  }
  next();
});

// Public Read Layer APIs (zero internal infra/model/provider spill!)
app.get('/api/config', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.json(loadConfig());
});

app.get('/api/grove', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.json(engine.getMetrics(loadConfig()));
});

app.get('/api/receipts', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  const cfg = loadConfig();
  res.json({
    receipts: engine.getReceipts(cfg),
    updatedAt: new Date().toISOString()
  });
});

app.post('/api/predict', (req, res) => {
  const move = String(req.body?.move || '');
  const handle = String(req.body?.handle || '');
  const out = engine.recordForecast(loadConfig(), move, handle);
  if (!out.ok) {
    res.status(400).json(out);
    return;
  }
  res.json(out);
});

app.post('/api/rpc', async (req, res) => {
  const method = String(req.body?.method || '');
  const params = Array.isArray(req.body?.params) ? req.body.params : [];
  const requestedChainId = Number(req.body?.chainId || 4663);
  const out = await handleCachedRpc(method, params, requestedChainId);
  res.status(out.ok ? 200 : 502).json(out);
});

app.post('/api/concierge', async (req, res) => {
  const message = String(req.body?.message || '').trim();
  if (!message) {
    res.status(400).json({ error: 'Please enter a question about GROVIA.' });
    return;
  }
  const out = await engine.answerConcierge(loadConfig(), message);
  res.json(out);
});

// Clean route aliases for multi-page build
app.get('/app', (_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'app', 'index.html'));
});

app.get('/app/*', (_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'app', 'index.html'));
});

app.get('/contracts', (_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'contracts.html'));
});

app.get('/docs', (_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'docs.html'));
});

app.use(express.static(DIST_DIR, { maxAge: '1h' }));

app.get('*', (_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

app.listen(PORT, HOST, () => {
  console.log(`[GROVIA] Local server running on http://${HOST}:${PORT} (mode=${loadConfig().siteMode})`);
});
