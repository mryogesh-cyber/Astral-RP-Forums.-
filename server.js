const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  store: new SQLiteStore({ db: 'sessions.db', dir: path.join(__dirname, 'db') }),
  secret: 'astral-rp-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 * 30 } // 30 days
}));

// Make current user available in all views
app.use((req, res, next) => {
  res.locals.currentUser = null;
  if (req.session.userId) {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
    res.locals.currentUser = user || null;
  }
  res.locals.siteName = 'Astral RP';
  next();
});

function requireLogin(req, res, next) {
  if (!req.session.userId) return res.redirect('/login');
  next();
}

// ---------- HOME ----------
app.get('/', (req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
  const stats = {
    threadCount: db.prepare('SELECT COUNT(*) AS c FROM threads').get().c,
    postCount: db.prepare('SELECT COUNT(*) AS c FROM posts').get().c,
    userCount: db.prepare('SELECT COUNT(*) AS c FROM users').get().c
  };

  const catWithCounts = categories.map(cat => {
    const threadCount = db.prepare('SELECT COUNT(*) AS c FROM threads WHERE category_id = ?').get(cat.id).c;
    const latest = db.prepare(`
      SELECT threads.title, threads.id, users.username, threads.created_at
      FROM threads JOIN users ON threads.user_id = users.id
      WHERE threads.category_id = ?
      ORDER BY threads.created_at DESC LIMIT 1
    `).get(cat.id);
    return { ...cat, threadCount, latest };
  });

  res.render('home', { categories: catWithCounts, stats });
});

// ---------- AUTH ----------
app.get('/register', (req, res) => res.render('register', { error: null }));

app.post('/register', (req, res) => {
  const { username, password, confirm } = req.body;
  if (!username || !password || password.length < 4) {
    return res.render('register', { error: 'Username required, password must be 4+ characters.' });
  }
  if (password !== confirm) {
    return res.render('register', { error: 'Passwords do not match.' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.render('register', { error: 'That username is already taken.' });
  }
  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare(
    'INSERT INTO users (username, password_hash) VALUES (?, ?)'
  ).run(username, hash);
  req.session.userId = info.lastInsertRowid;
  res.redirect('/');
});

app.get('/login', (req, res) => res.render('login', { error: null }));

app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.render('login', { error: 'Invalid username or password.' });
  }
  req.session.userId = user.id;
  res.redirect('/');
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

// ---------- CATEGORY / THREAD LIST ----------
app.get('/category/:id', (req, res) => {
  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!category) return res.status(404).send('Category not found');

  const threads = db.prepare(`
    SELECT threads.*, users.username, users.avatar_emoji,
      (SELECT COUNT(*) FROM posts WHERE posts.thread_id = threads.id) AS replyCount
    FROM threads JOIN users ON threads.user_id = users.id
    WHERE threads.category_id = ?
    ORDER BY threads.is_pinned DESC, threads.created_at DESC
  `).all(req.params.id);

  res.render('category', { category, threads });
});

app.get('/category/:id/new-thread', requireLogin, (req, res) => {
  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!category) return res.status(404).send('Category not found');
  res.render('new-thread', { category, error: null });
});

app.post('/category/:id/new-thread', requireLogin, (req, res) => {
  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!category) return res.status(404).send('Category not found');
  const { title, body } = req.body;
  if (!title || !body) {
    return res.render('new-thread', { category, error: 'Title and message are required.' });
  }
  const threadInfo = db.prepare(
    'INSERT INTO threads (category_id, user_id, title) VALUES (?, ?, ?)'
  ).run(category.id, req.session.userId, title);
  db.prepare(
    'INSERT INTO posts (thread_id, user_id, body) VALUES (?, ?, ?)'
  ).run(threadInfo.lastInsertRowid, req.session.userId, body);
  res.redirect('/thread/' + threadInfo.lastInsertRowid);
});

// ---------- THREAD VIEW ----------
app.get('/thread/:id', (req, res) => {
  const thread = db.prepare(`
    SELECT threads.*, categories.name AS categoryName, categories.id AS categoryId
    FROM threads JOIN categories ON threads.category_id = categories.id
    WHERE threads.id = ?
  `).get(req.params.id);
  if (!thread) return res.status(404).send('Thread not found');

  db.prepare('UPDATE threads SET views = views + 1 WHERE id = ?').run(req.params.id);

  const posts = db.prepare(`
    SELECT posts.*, users.username, users.avatar_emoji, users.bio, users.role
    FROM posts JOIN users ON posts.user_id = users.id
    WHERE posts.thread_id = ?
    ORDER BY posts.created_at ASC
  `).all(req.params.id);

  res.render('thread', { thread, posts });
});

app.post('/thread/:id/reply', requireLogin, (req, res) => {
  const thread = db.prepare('SELECT * FROM threads WHERE id = ?').get(req.params.id);
  if (!thread) return res.status(404).send('Thread not found');
  if (thread.is_locked) return res.status(403).send('This thread is locked.');
  const { body } = req.body;
  if (body && body.trim().length > 0) {
    db.prepare(
      'INSERT INTO posts (thread_id, user_id, body) VALUES (?, ?, ?)'
    ).run(thread.id, req.session.userId, body);
  }
  res.redirect('/thread/' + thread.id + '#bottom');
});

// ---------- PROFILE ----------
app.get('/user/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).send('User not found');
  const postCount = db.prepare('SELECT COUNT(*) AS c FROM posts WHERE user_id = ?').get(user.id).c;
  const threadCount = db.prepare('SELECT COUNT(*) AS c FROM threads WHERE user_id = ?').get(user.id).c;
  res.render('profile', { user, postCount, threadCount });
});

app.listen(PORT, () => {
  console.log(`Astral RP forum running at http://localhost:${PORT}`);
});
