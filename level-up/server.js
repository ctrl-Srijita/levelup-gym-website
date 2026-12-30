'use strict';

const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- secret used to sign login cookies ----------
   Uses JWT_SECRET from the environment if set, otherwise generates one
   once and keeps it in data/secret.key so logins survive restarts. */
function getSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const file = path.join(DATA_DIR, 'secret.key');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(file, secret, { mode: 0o600 });
  return secret;
}
const SECRET = getSecret();

/* ---------- database ----------
   A small JSON-file database (data/db.json). No native modules, so
   `npm install` works on any computer. Every change is written to disk
   immediately, so nothing is lost when the server restarts. */
const DB_FILE = path.join(DATA_DIR, 'db.json');
let state = { users: [], logs: [], nextUserId: 1, nextLogId: 1 };

if (fs.existsSync(DB_FILE)) {
  try {
    state = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    console.error('Could not read data/db.json (file damaged?). Restore a backup or delete it to start fresh.');
    process.exit(1);
  }
}

function persist() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state));
  try {
    fs.renameSync(tmp, DB_FILE);
  } catch (e) {
    // Windows can briefly lock files (antivirus/indexing); fall back to a direct write
    fs.writeFileSync(DB_FILE, JSON.stringify(state));
    try { fs.unlinkSync(tmp); } catch (_) {}
  }
}

const q = {
  userByEmail: { get: (email) => state.users.find((u) => u.email === email) },
  userById: {
    get: (id) => {
      const u = state.users.find((x) => x.id === id);
      return u ? { id: u.id, name: u.name, email: u.email } : undefined;
    }
  },
  insertUser: {
    run: (name, email, hash) => {
      const id = state.nextUserId++;
      state.users.push({ id, name, email, password_hash: hash, created_at: new Date().toISOString() });
      persist();
      return { lastInsertRowid: id };
    }
  },
  logsFor: {
    all: (uid) => state.logs
      .filter((l) => l.user_id === uid)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id))
      .map((l) => ({ id: l.id, date: l.date, weight: l.weight, note: l.note }))
  },
  countLogs: { get: (uid) => ({ n: state.logs.filter((l) => l.user_id === uid).length }) },
  insertLog: {
    run: (uid, date, weight, note) => {
      const id = state.nextLogId++;
      state.logs.push({ id, user_id: uid, date, weight, note, created_at: new Date().toISOString() });
      persist();
      return { lastInsertRowid: id };
    }
  },
  deleteLog: {
    run: (id, uid) => {
      const before = state.logs.length;
      state.logs = state.logs.filter((l) => !(l.id === id && l.user_id === uid));
      const changes = before - state.logs.length;
      if (changes) persist();
      return { changes };
    }
  }
};

/* ---------- helpers ---------- */
const NOTES = ['Push', 'Pull', 'Legs', 'Cardio', 'Rest'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

function isRealDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const d = new Date(str + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === str;
}

function setSession(res, userId) {
  const token = jwt.sign({ sub: userId }, SECRET, { expiresIn: '7d' });
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PROD,
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function currentUser(req) {
  const token = req.cookies && req.cookies.token;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, SECRET);
    return q.userById.get(payload.sub) || null;
  } catch (e) {
    return null;
  }
}

function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });
  req.user = user;
  next();
}

/* ---------- app ---------- */
const app = express();
app.disable('x-powered-by');
if (IS_PROD) app.set('trust proxy', 1);
app.use((req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in a few minutes.' }
});

/* ---------- auth routes ---------- */
app.post('/api/register', authLimiter, (req, res) => {
  const name = String((req.body && req.body.name) || '').trim();
  const email = String((req.body && req.body.email) || '').trim().toLowerCase();
  const password = String((req.body && req.body.password) || '');

  if (name.length < 1 || name.length > 60) return res.status(400).json({ error: 'Please enter your name.' });
  if (!EMAIL_RE.test(email) || email.length > 120) return res.status(400).json({ error: 'Please enter a valid email.' });
  if (password.length < 8 || password.length > 100) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (q.userByEmail.get(email)) return res.status(409).json({ error: 'An account with this email already exists.' });

  const hash = bcrypt.hashSync(password, 10);
  const info = q.insertUser.run(name, email, hash);
  setSession(res, info.lastInsertRowid);
  res.status(201).json({ user: { id: info.lastInsertRowid, name, email } });
});

app.post('/api/login', authLimiter, (req, res) => {
  const email = String((req.body && req.body.email) || '').trim().toLowerCase();
  const password = String((req.body && req.body.password) || '');
  const row = q.userByEmail.get(email);
  const ok = bcrypt.compareSync(password, row ? row.password_hash : DUMMY_HASH);
  if (!row || !ok) return res.status(401).json({ error: 'Incorrect email or password.' });
  setSession(res, row.id);
  res.json({ user: { id: row.id, name: row.name, email: row.email } });
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('token', { httpOnly: true, sameSite: 'lax', secure: IS_PROD });
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  res.json({ user: currentUser(req) });
});

/* ---------- tracker routes ---------- */
app.get('/api/logs', requireAuth, (req, res) => {
  res.json({ logs: q.logsFor.all(req.user.id) });
});

app.post('/api/logs', requireAuth, (req, res) => {
  const date = req.body && req.body.date;
  const weight = Number(req.body && req.body.weight);
  const note = req.body && req.body.note;

  if (!isRealDate(date)) return res.status(400).json({ error: 'Please pick a valid date.' });
  if (!isFinite(weight) || weight < 20 || weight > 400) return res.status(400).json({ error: 'Enter a weight between 20 and 400 kg.' });
  if (!NOTES.includes(note)) return res.status(400).json({ error: 'Invalid session type.' });
  if (q.countLogs.get(req.user.id).n >= 5000) return res.status(400).json({ error: 'Log limit reached.' });

  const rounded = Math.round(weight * 10) / 10;
  const info = q.insertLog.run(req.user.id, date, rounded, note);
  res.status(201).json({ log: { id: info.lastInsertRowid, date, weight: rounded, note } });
});

app.delete('/api/logs/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid entry.' });
  const info = q.deleteLog.run(id, req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Entry not found.' });
  res.json({ ok: true });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

/* ---------- website ---------- */
app.use(express.static(path.join(__dirname, 'public')));

/* ---------- errors ---------- */
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log('Level Up is running at http://localhost:' + PORT);
});
