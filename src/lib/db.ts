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

    CREATE TABLE IF NOT EXISTS equipment (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      item_type TEXT NOT NULL DEFAULT 'เบิกจ่าย',
      category TEXT NOT NULL DEFAULT 'วัสดุ',
      quantity INTEGER NOT NULL DEFAULT 1,
      available INTEGER NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'ชิ้น',
      location TEXT DEFAULT 'ตู้เก็บอุปกรณ์ A1',
      status TEXT CHECK(status IN ('AVAILABLE', 'BORROWED', 'DAMAGED', 'LOST', 'SUSPENDED')) NOT NULL DEFAULT 'AVAILABLE',
      description TEXT,
      purchase_date TEXT,
      image_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS borrow_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_no TEXT UNIQUE NOT NULL,
      user_id INTEGER,
      user_name TEXT NOT NULL,
      user_student_id TEXT NOT NULL,
      equipment_id INTEGER NOT NULL,
      equipment_code TEXT NOT NULL,
      equipment_name TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      borrow_date TEXT NOT NULL,
      return_date TEXT NOT NULL,
      purpose TEXT NOT NULL,
      status TEXT CHECK(status IN ('PENDING', 'APPROVED', 'REJECTED', 'BORROWED', 'RETURNED')) NOT NULL DEFAULT 'PENDING',
      admin_note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Migration: Add raw_password column if table existed without it
  try {
    db.prepare('ALTER TABLE users ADD COLUMN raw_password TEXT').run();
  } catch {
    // Column already exists
  }

  // Migration: Add avatar_url column for optional user profile picture
  try {
    db.prepare('ALTER TABLE users ADD COLUMN avatar_url TEXT').run();
  } catch {
    // Column already exists
  }

  // Migration: Add item_type column if table existed without it
  try {
    db.prepare("ALTER TABLE equipment ADD COLUMN item_type TEXT DEFAULT 'เบิกจ่าย'").run();
  } catch {
    // Column already exists
  }

  // Migration: Add purchase_date column if table existed without it
  try {
    db.prepare("ALTER TABLE equipment ADD COLUMN purchase_date TEXT").run();
  } catch {
    // Column already exists
  }

  // Migration: Add title and items_json columns to borrow_requests
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN title TEXT").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN items_json TEXT").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN prep_status TEXT DEFAULT 'NONE'").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN prepared_items_json TEXT").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN reschedule_status TEXT DEFAULT 'NONE'").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN proposed_borrow_date TEXT").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN proposed_return_date TEXT").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN reschedule_note TEXT").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN return_req_status TEXT DEFAULT 'NONE'").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN return_appointment_date TEXT").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN proposed_return_appt TEXT").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN return_note TEXT").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN returned_items_json TEXT").run();
  } catch {
    // Column already exists
  }
  try {
    db.prepare("ALTER TABLE borrow_requests ADD COLUMN returned_at DATETIME").run();
  } catch {
    // Column already exists
  }

  // Create borrow_request_items table and damage_reports table
  db.exec(`
    CREATE TABLE IF NOT EXISTS borrow_request_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      equipment_id INTEGER NOT NULL,
      equipment_code TEXT NOT NULL,
      equipment_name TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit TEXT DEFAULT 'ชิ้น',
      item_type TEXT DEFAULT 'เบิกจ่าย',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS damage_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER,
      request_no TEXT,
      user_id INTEGER,
      user_name TEXT,
      user_student_id TEXT,
      equipment_id INTEGER,
      equipment_code TEXT,
      equipment_name TEXT NOT NULL,
      issue_type TEXT CHECK(issue_type IN ('DAMAGED', 'LOST', 'MALFUNCTION')) NOT NULL DEFAULT 'DAMAGED',
      quantity INTEGER NOT NULL DEFAULT 1,
      severity TEXT DEFAULT 'MEDIUM',
      description TEXT,
      image_url TEXT,
      status TEXT CHECK(status IN ('OPEN', 'INVESTIGATING', 'REPAIRING', 'RESOLVED')) NOT NULL DEFAULT 'OPEN',
      admin_note TEXT,
      resolution_type TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Migration: ตรวจสอบตาราง damage_reports เดิมถ้ายังมี CHECK constraint เก่า ('OPEN', 'RESOLVED') ให้ปรับโครงสร้างอย่างปลอดภัย
  try {
    const schemaRow = db
      .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'damage_reports'")
      .get() as { sql?: string } | undefined;
    if (schemaRow?.sql && (!schemaRow.sql.includes('INVESTIGATING') || !schemaRow.sql.includes('MALFUNCTION'))) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS damage_reports_v2 (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          request_id INTEGER,
          request_no TEXT,
          user_id INTEGER,
          user_name TEXT,
          user_student_id TEXT,
          equipment_id INTEGER,
          equipment_code TEXT,
          equipment_name TEXT NOT NULL,
          issue_type TEXT CHECK(issue_type IN ('DAMAGED', 'LOST', 'MALFUNCTION')) NOT NULL DEFAULT 'DAMAGED',
          quantity INTEGER NOT NULL DEFAULT 1,
          severity TEXT DEFAULT 'MEDIUM',
          description TEXT,
          image_url TEXT,
          status TEXT CHECK(status IN ('OPEN', 'INVESTIGATING', 'REPAIRING', 'RESOLVED')) NOT NULL DEFAULT 'OPEN',
          admin_note TEXT,
          resolution_type TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO damage_reports_v2 (
          id, request_id, request_no, user_id, user_name, user_student_id,
          equipment_id, equipment_code, equipment_name, issue_type, quantity, description, status, created_at
        )
        SELECT
          id, request_id, request_no, user_id, user_name, user_student_id,
          equipment_id, equipment_code, equipment_name, issue_type, quantity, description, status, created_at
        FROM damage_reports;
        DROP TABLE damage_reports;
        ALTER TABLE damage_reports_v2 RENAME TO damage_reports;
      `);
    }
  } catch {
    // Migration already applied or skipped
  }

  // Migration: เพิ่มคอลัมน์สำหรับการนัดหมายส่งคืน/รับชิ้นใหม่ทดแทนใน damage_reports
  const damageAlterColumns = [
    "ALTER TABLE damage_reports ADD COLUMN request_action TEXT DEFAULT 'RETURN_ONLY'",
    "ALTER TABLE damage_reports ADD COLUMN appointment_date TEXT",
    "ALTER TABLE damage_reports ADD COLUMN proposed_appointment_date TEXT",
    "ALTER TABLE damage_reports ADD COLUMN schedule_status TEXT DEFAULT 'NONE'",
    "ALTER TABLE damage_reports ADD COLUMN schedule_note TEXT",
    "ALTER TABLE damage_reports ADD COLUMN replacement_delivered INTEGER DEFAULT 0",
    "ALTER TABLE damage_reports ADD COLUMN borrow_deducted INTEGER DEFAULT 0",
    "ALTER TABLE damage_reports ADD COLUMN damaged_confirmed_qty INTEGER DEFAULT 0",
    "ALTER TABLE damage_reports ADD COLUMN normal_confirmed_qty INTEGER DEFAULT 0",
    "ALTER TABLE damage_reports ADD COLUMN received_qty INTEGER DEFAULT 0",
  ];
  for (const sql of damageAlterColumns) {
    try {
      db.prepare(sql).run();
    } catch {
      // Column already exists
    }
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

  // Seed default equipment from mockup if table is empty
  const equipmentCount = db.prepare('SELECT COUNT(*) as count FROM equipment').get() as { count: number };
  if (equipmentCount.count === 0) {
    const insertEquip = db.prepare(`
      INSERT INTO equipment (code, name, category, quantity, available, unit, location, status, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertEquip.run('001', 'Alcohol Sensor', 'วัสดุ', 10, 6, 'ชิ้น', 'ตู้เก็บเซนเซอร์ B1', 'AVAILABLE', 'โมดูลเซนเซอร์ตรวจวัดแอลกอฮอล์ MQ-3 สำหรับโปรเจกต์ IoT');
    insertEquip.run('002', 'Ultrasonic Sensor', 'วัสดุ', 15, 9, 'ชิ้น', 'ตู้เก็บเซนเซอร์ B1', 'AVAILABLE', 'โมดูลอัลตราโซนิก HC-SR04 สำหรับวัดระยะทาง');
    insertEquip.run('003', 'LDR Sensor', 'วัสดุ', 20, 11, 'ชิ้น', 'กล่องอุปกรณ์โมดูล C3', 'AVAILABLE', 'เซนเซอร์วัดความเข้มแสง Photoresistor Module');
    insertEquip.run('004', 'IR optical Sensor', 'วัสดุ', 8, 4, 'ชิ้น', 'ตู้เก็บเซนเซอร์ B2', 'AVAILABLE', 'เซนเซอร์อินฟราเรดตรวจจับวัตถุและสิ่งกีดขวาง');
    insertEquip.run('005', 'เครื่องพิมพ์ 3 มิติ (Creality Ender-3)', 'เครื่องจักร', 4, 3, 'เครื่อง', 'โซนเครื่องพิมพ์ 3D', 'AVAILABLE', '3D Printer สำหรับขึ้นรูปชิ้นงานด้วยเส้นพลาสติก PLA/PETG');
    insertEquip.run('006', 'เครื่องตัดเลเซอร์ (CO2 Laser 60W)', 'เครื่องจักร', 2, 1, 'เครื่อง', 'ห้องเครื่องจักรกลตัดเลเซอร์', 'BORROWED', 'Laser Cutter สำหรับตัดและแกะสลักอะคริลิกและไม้ MDF');
    insertEquip.run('007', 'ชุดหัวแร้งบัดกรีดิจิตอล', 'เครื่องมือช่าง', 12, 10, 'ชุด', 'โต๊ะปฏิบัติการอิเล็กทรอนิกส์ 1', 'AVAILABLE', 'ชุดบัดกรีปรับอุณหภูมิพร้อมแท่นวางและตะกั่วบัดกรี');
    insertEquip.run('008', 'Digital Multimeter', 'เครื่องมือช่าง', 10, 8, 'เครื่อง', 'ตู้เก็บมิเตอร์ D1', 'AVAILABLE', 'เครื่องวัดแรงดัน กระแสไฟฟ้า และความต้านทานดิจิตอล');
  }
}

export default getDB;
