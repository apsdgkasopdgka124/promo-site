require('dotenv').config();
const express = require('express');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
app.set('trust proxy', 1); // Для работы на Render
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const CONTENT_FILE = path.join(DATA_DIR, 'content.json');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- content store ---------- */
const DEFAULT_CONTENT = {
  title: 'Заголовок сайта',
  subtitle: 'Короткий, красивый подзаголовок',
  text: 'Здесь будет текст.',
  media: null // Тут теперь будет храниться просто ссылка
};
function readContent() {
  try { return { ...DEFAULT_CONTENT, ...JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8')) }; }
  catch { return { ...DEFAULT_CONTENT }; }
}
function writeContent(c) { fs.writeFileSync(CONTENT_FILE, JSON.stringify(c, null, 2)); }

/* ---------- security headers ---------- */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

/* ---------- rate limit ---------- */
const globalLimiter = rateLimit({
  windowMs: 60_000, max: 200, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Слишком много запросов.' }
});
const authLimiter = rateLimit({
  windowMs: 15 * 60_000, max: 10,
  message: { error: 'Слишком много попыток входа.' }
});
app.use(globalLimiter);

/* ---------- static & parsers ---------- */
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

app.use(session({
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 4 * 60 * 60 * 1000 }
}));

/* ---------- auth ---------- */
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'admin123';

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function requireAuth(req, res, next) {
  if (req.session && req.session.admin) return next();
  return res.status(401).json({ error: 'unauthorized' });
}

app.post('/api/login', authLimiter, (req, res) => {
  const { username = '', password = '' } = req.body || {};
  const okUser = safeEqual(username, ADMIN_USER);
  const okPass = safeEqual(password, ADMIN_PASS);
  if (!okUser || !okPass) return res.status(401).json({ error: 'Неверный логин или пароль' });
  req.session.admin = true;
  res.json({ ok: true });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/session', (req, res) => {
  res.json({ admin: !!(req.session && req.session.admin) });
});

/* ---------- content API ---------- */
app.get('/api/content', (req, res) => res.json(readContent()));

app.post('/api/content', requireAuth, (req, res) => {
  const { title, subtitle, text } = req.body || {};
  const c = readContent();
  if (typeof title    === 'string' && title.length    <= 200)   c.title = title;
  if (typeof subtitle === 'string' && subtitle.length <= 300)   c.subtitle = subtitle;
  if (typeof text     === 'string' && text.length     <= 20000) c.text = text;
  writeContent(c);
  res.json({ ok: true, content: c });
});

/* ---------- media API (по ссылке) ---------- */
app.post('/api/media', requireAuth, (req, res) => {
  const { url } = req.body || {};
  const c = readContent();
  if (typeof url === 'string' && url.length <= 1000) {
    c.media = url;
    writeContent(c);
    res.json({ ok: true, media: c.media });
  } else {
    res.status(400).json({ error: 'Неверная ссылка' });
  }
});

app.post('/api/media/delete', requireAuth, (req, res) => {
  const c = readContent();
  c.media = null;
  writeContent(c);
  res.json({ ok: true });
});

/* ---------- admin page ---------- */
app.get('/admin', (req, res) => {
  const pass = req.query.pass;
  if (pass && safeEqual(pass, ADMIN_PASS)) {
    req.session.admin = true;
    return res.redirect('/admin');
  }
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ http://localhost:${PORT}`);
});