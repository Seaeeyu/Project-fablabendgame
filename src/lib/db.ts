import Database from 'better-sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';

const dbPath = path.join(process.cwd(), 'fablab.db');

let dbInstance: Database.Database | null = null;
let initialized = false;

export function getDB(): Database.Database {
  if (!dbInstance) {
    dbInstance = new Database(dbPath, { timeout: 10000 });
    dbInstance.pragma('journal_mode = WAL');
    dbInstance.pragma('foreign_keys = ON');
    dbInstance.pragma('busy_timeout = 10000');
  }

  if (!initialized) {
    initDB(dbInstance);
    initialized = true;
  }

  return dbInstance;
}

function initDB(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      phone TEXT,
      password_hash TEXT NOT NULL,
      raw_password TEXT,
      role TEXT CHECK(role IN ('USER', 'ADMIN', 'SUPER_ADMIN')) NOT NULL DEFAULT 'USER',
      department TEXT DEFAULT 'วิทยาการคอมพิวเตอร์',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Migration: Add raw_password column if table existed without it
  try {
    db.prepare('ALTER TABLE users ADD COLUMN raw_password TEXT').run();
  } catch {
    // Column already exists
  }

  // Update default accounts with raw_password for easy viewing
  const superAdmin = db.prepare('SELECT id, raw_password FROM users WHERE role = ?').get('SUPER_ADMIN') as any;
  if (!superAdmin) {
    const hash = bcrypt.hashSync('superadmin1234', 10);
    db.prepare(`
      INSERT INTO users (student_id, email, name, phone, password_hash, raw_password, role, department)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run('SUPER001', 'superadmin@fablab.rmutt.ac.th', 'อาจารย์ประจำห้องปฏิบัติการ FabLab', '0812345678', hash, 'superadmin1234', 'SUPER_ADMIN', 'สาขาวิชาวิทยาการคอมพิวเตอร์');
  } else if (!superAdmin.raw_password) {
    db.prepare('UPDATE users SET raw_password = ? WHERE role = ?').run('superadmin1234', 'SUPER_ADMIN');
  }

  const staffAdmin = db.prepare('SELECT id, raw_password FROM users WHERE role = ?').get('ADMIN') as any;
  if (!staffAdmin) {
    const hash = bcrypt.hashSync('admin1234', 10);
    db.prepare(`
      INSERT INTO users (student_id, email, name, phone, password_hash, raw_password, role, department)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run('STAFF001', 'staff@fablab.rmutt.ac.th', 'เจ้าหน้าที่ดูแลห้องปฏิบัติการ FabLab', '0898765432', hash, 'admin1234', 'ADMIN', 'ศูนย์ FabLab คณะวิทยาศาสตร์ฯ');
  } else if (!staffAdmin.raw_password) {
    db.prepare('UPDATE users SET raw_password = ? WHERE role = ?').run('admin1234', 'ADMIN');
  }
}

export default getDB;
