const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const db = new Database(path.join(__dirname, 'db', 'forum.db'));

db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  avatar_emoji TEXT DEFAULT '🎮',
  bio TEXT DEFAULT '',
  role TEXT DEFAULT 'member',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT '🗂️',
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS threads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  is_pinned INTEGER DEFAULT 0,
  is_locked INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (thread_id) REFERENCES threads(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);
`);

// Seed default categories if empty
const catCount = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c;
if (catCount === 0) {
  const insertCat = db.prepare(
    'INSERT INTO categories (name, description, icon, sort_order) VALUES (?, ?, ?, ?)'
  );
  const defaults = [
    ['Announcements', 'News and updates from the Astral RP team', '📣', 1],
    ['General Discussion', 'Talk about anything RPG and gaming related', '💬', 2],
    ['Character Creation', 'Build, share, and discuss your characters', '🧙', 3],
    ['Roleplay Threads', 'Active and open roleplay scenes', '⚔️', 4],
    ['World Lore', 'Lore, maps, and worldbuilding discussion', '🗺️', 5],
    ['Off Topic', 'Anything not RPG related', '☕', 6]
  ];
  for (const d of defaults) insertCat.run(...d);
}

// Seed an admin account if no users exist (username: admin / password: admin123)
const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
if (userCount === 0) {
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare(
    'INSERT INTO users (username, password_hash, avatar_emoji, bio, role) VALUES (?, ?, ?, ?, ?)'
  ).run('admin', hash, '👑', 'Founder of Astral RP', 'admin');
}

module.exports = db;
