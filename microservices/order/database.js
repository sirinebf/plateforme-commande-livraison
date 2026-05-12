const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./orders.db');

db.run(`CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  items TEXT NOT NULL,
  total REAL NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
)`);

module.exports = db;