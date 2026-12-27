const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DEFAULT_DB = {
  users: {},       // { [jid]: { xp, level, coins, wins, streak, daily, banned, premium, cmds, warns } }
  groups: {},      // { [jid]: { antilink, welcome, mute, warns: {}, absen: null, poll: null, notes: {} } }
  stats: {
    totalCommands: 0,
    startedAt: Date.now(),
    perCategory: {},
  },
  games: {},       // active games per chat jid
  todos: {},       // personal reminders/notes per user jid
};

let dbCache = null;
let saveTimer = null;

function loadDB() {
  if (dbCache) return dbCache;
  try {
    if (fs.existsSync(DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
      dbCache = {
        ...DEFAULT_DB,
        ...parsed,
        stats: { ...DEFAULT_DB.stats, ...(parsed.stats || {}) },
        users: parsed.users || {},
        groups: parsed.groups || {},
        games: parsed.games || {},
        todos: parsed.todos || {},
      };
      return dbCache;
    }
  } catch (err) {
    console.error('[DB] Gagal membaca db.json, membuat ulang:', err.message);
  }
  dbCache = JSON.parse(JSON.stringify(DEFAULT_DB));
  saveDBNow();
  return dbCache;
}

function saveDBNow() {
  try {
    if (!dbCache) return;
    fs.writeFileSync(DB_PATH, JSON.stringify(dbCache, null, 2), 'utf8');
  } catch (err) {
    console.error('[DB] Gagal menyimpan db.json:', err.message);
  }
}

function saveDB() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDBNow, 500);
}

function getUser(jid) {
  const db = loadDB();
  if (!db.users[jid]) {
    db.users[jid] = {
      xp: 0,
      level: 1,
      coins: 100,
      wins: 0,
      streak: 0,
      lastDaily: 0,
      banned: false,
      premium: false,
      tier: 'free',
      cmds: 0,
      name: '',
      joinedAt: Date.now(),
    };
    saveDB();
  }
  return db.users[jid];
}

function addXP(jid, amount = 10) {
  const u = getUser(jid);
  u.xp += amount;
  const needed = u.level * 100;
  let leveledUp = false;
  if (u.xp >= needed) {
    u.level += 1;
    u.xp -= needed;
    u.coins += 50 * u.level;
    leveledUp = true;
  }
  saveDB();
  return { user: u, leveledUp };
}

function getGroup(jid) {
  const db = loadDB();
  if (!db.groups[jid]) {
    db.groups[jid] = {
      name: '',
      allowed: true,
      prayer: false,
      antilink: false,
      welcome: true,
      mute: false,
      badword: false,
      warns: {},
      absen: null,
      poll: null,
      notes: {},
    };
    saveDB();
  } else {
    if (typeof db.groups[jid].allowed !== 'boolean') db.groups[jid].allowed = true;
    if (typeof db.groups[jid].prayer !== 'boolean') db.groups[jid].prayer = false;
    if (typeof db.groups[jid].name !== 'string') db.groups[jid].name = '';
  }
  return db.groups[jid];
}

function recordCommand(category, jid) {
  const db = loadDB();
  db.stats.totalCommands = (db.stats.totalCommands || 0) + 1;
  db.stats.perCategory[category] = (db.stats.perCategory[category] || 0) + 1;
  if (jid) {
    const u = getUser(jid);
    u.cmds = (u.cmds || 0) + 1;
  }
  saveDB();
}

function resetDB() {
  dbCache = JSON.parse(JSON.stringify(DEFAULT_DB));
  saveDBNow();
}

module.exports = {
  loadDB,
  saveDB,
  saveDBNow,
  getUser,
  addXP,
  getGroup,
  recordCommand,
  resetDB,
  DB_PATH,
};
