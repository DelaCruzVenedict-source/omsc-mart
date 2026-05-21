'use strict';
const mysql = require('mysql2/promise');

const DB_CONFIG = {
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '',           // XAMPP default: no password
  database: 'omsc_mart',
  waitForConnections: true,
  connectionLimit: 10,
};

let pool = null;

function getPool() {
  if (!pool) pool = mysql.createPool(DB_CONFIG);
  return pool;
}

// Synchronous-style wrapper used throughout the app
// Returns rows for SELECT, insertId/affectedRows for others
async function query(sql, params = []) {
  const [rows] = await getPool().execute(sql, params);
  return rows;
}

async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

async function run(sql, params = []) {
  const [result] = await getPool().execute(sql, params);
  return { lastInsertRowid: result.insertId, changes: result.affectedRows };
}

module.exports = { query, queryOne, run, getPool };
