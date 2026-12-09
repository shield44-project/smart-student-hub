import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), "data", "app.db");

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL CHECK (role IN ('student','teacher')),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  usn TEXT, age INTEGER, branch TEXT, sem INTEGER, section TEXT,
  department TEXT, subjects TEXT, teaches TEXT,
  onboarded INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT, branch TEXT NOT NULL, sem INTEGER NOT NULL, name TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')), UNIQUE(branch, sem, name)
);
CREATE TABLE IF NOT EXISTS chat_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT, section_id INTEGER REFERENCES sections(id) ON DELETE CASCADE,
  name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'custom', created_by INTEGER REFERENCES users(id),
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS group_members (
  group_id INTEGER REFERENCES chat_groups(id) ON DELETE CASCADE, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, user_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, group_id INTEGER NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id), body TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS doubts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
  anonymous INTEGER NOT NULL DEFAULT 1, subject TEXT, topic TEXT, title TEXT NOT NULL, body TEXT,
  branch TEXT, sem INTEGER, section TEXT, status TEXT DEFAULT 'open', created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS doubt_answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, doubt_id INTEGER NOT NULL REFERENCES doubts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id), body TEXT NOT NULL, anonymous INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS votes (
  kind TEXT NOT NULL, item_id INTEGER NOT NULL, user_id INTEGER NOT NULL, PRIMARY KEY (kind, item_id, user_id)
);
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
  subject TEXT NOT NULL, faculty TEXT, lecture_date TEXT, clarity INTEGER, pace INTEGER, engagement INTEGER,
  confusing_topic TEXT, comment TEXT, branch TEXT, sem INTEGER, section TEXT, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS confusion (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, subject TEXT, topic TEXT,
  branch TEXT, sem INTEGER, section TEXT, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS timetables (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL, updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL DEFAULT 'personal', branch TEXT, sem INTEGER, section TEXT,
  title TEXT NOT NULL, start TEXT NOT NULL, end TEXT, kind TEXT DEFAULT 'event', exam TEXT, source TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL, url TEXT, kind TEXT, course TEXT, source TEXT DEFAULT 'manual', external_id TEXT,
  posted_at TEXT, meta TEXT, created_at TEXT DEFAULT (datetime('now')), UNIQUE(user_id, source, external_id)
);
CREATE TABLE IF NOT EXISTS revision (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, topic_key TEXT NOT NULL,
  course TEXT, unit TEXT, topic TEXT, confidence INTEGER DEFAULT 0, reviews INTEGER DEFAULT 0,
  last_reviewed TEXT, next_due TEXT, PRIMARY KEY (user_id, topic_key)
);
CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
  branch TEXT, sem INTEGER, section TEXT, title TEXT NOT NULL, body TEXT, url TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS advice (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id), topic TEXT, text TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS live_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id),
  anonymous INTEGER NOT NULL DEFAULT 1, kind TEXT NOT NULL DEFAULT 'chat', body TEXT NOT NULL,
  answered INTEGER DEFAULT 0, pinned INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_live_room ON live_messages(room, id);
CREATE INDEX IF NOT EXISTS idx_messages_group ON messages(group_id, id);
CREATE INDEX IF NOT EXISTS idx_events_scope ON events(scope, branch, sem, section);
CREATE INDEX IF NOT EXISTS idx_doubts_class ON doubts(branch, sem, section);
`;

export const DEFAULT_SECTIONS = ["A", "B", "C", "D", "E", "F"];

function open() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(SCHEMA);
  return db;
}

const g = globalThis;
export const db = g.__ssh_db || (g.__ssh_db = open());
db.exec(SCHEMA); // idempotent; picks up new tables after hot reloads too

export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const get = (sql, ...p) => db.prepare(sql).get(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);

// Creates the section (and its default A-F siblings for that branch+sem) plus each section's chat group.
export function ensureSection(branch, sem, name) {
  if (!branch || !sem || !name) return null;
  const B = String(branch).toUpperCase().trim();
  const S = Number(sem);
  const N = String(name).toUpperCase().trim();
  const names = new Set([...DEFAULT_SECTIONS, N]);
  for (const n of names) {
    const r = run("INSERT OR IGNORE INTO sections (branch, sem, name) VALUES (?, ?, ?)", B, S, n);
    if (r.changes) {
      run("INSERT INTO chat_groups (section_id, name, kind) VALUES (?, ?, 'section')", Number(r.lastInsertRowid), `${B} · Sem ${S} · Section ${n}`);
    }
  }
  return get("SELECT * FROM sections WHERE branch=? AND sem=? AND name=?", B, S, N);
}
