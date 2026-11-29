import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import getDB from '@/lib/db';
import bcrypt from 'bcryptjs';

async function checkSuperAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get('fablab_token')?.value;
  if (!token) return null;
  const decoded = verifyToken(token);
  if (!decoded || decoded.role !== 'SUPER_ADMIN') return null;
  return decoded;
}

// 1. GET: ดึงรายการผู้ใช้ทั้งหมด พร้อม raw_password สำหรับแสดงในตาราง
export async function GET() {
  try {
    const admin = await checkSuperAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง (สำหรับผู้ดูแลสูงสุดเท่านั้น)' }, { status: 403 });
    }

    const db = getDB();
    const users = db.prepare(`
      SELECT id, student_id, name, email, phone, role, department, created_at, 
             COALESCE(raw_password, '******') as raw_password 
      FROM users 
      ORDER BY id DESC
    `).all();

    return NextResponse.json({ users });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// 2. POST: เพิ่มผู้ใช้งานใหม่
export async function POST(request: Request) {
  try {
    const admin = await checkSuperAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 });
    }

    const body = await request.json();
    const { studentId, name, email, phone, role, password, department } = body;

    if (!studentId || !name || !email || !password) {
      return NextResponse.json({ error: 'กรุณากรอกข้อมูลสำคัญให้ครบถ้วน' }, { status: 400 });
    }

    const db = getDB();
    const existing = db.prepare('SELECT id FROM users WHERE student_id = ? OR email = ?').get(studentId.trim(), email.trim());
    if (existing) {
      return NextResponse.json({ error: 'รหัสนักศึกษา/บุคลากร หรือ อีเมลนี้ มีในระบบแล้ว' }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const assignedRole = role || 'USER';

    const result = db.prepare(`
      INSERT INTO users (student_id, email, name, phone, password_hash, raw_password, role, department)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(studentId.trim(), email.trim().toLowerCase(), name.trim(), phone?.trim() || null, passwordHash, password.trim(), assignedRole, department || 'วิทยาการคอมพิวเตอร์');

    return NextResponse.json({
      message: 'เพิ่มผู้ใช้งานสำเร็จ',
      userId: result.lastInsertRowid
    }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// 3. PUT: แก้ไขข้อมูลผู้ใช้
export async function PUT(request: Request) {
  try {
    const admin = await checkSuperAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 });
    }

    const body = await request.json();
    const { id, studentId, name, email, phone, role, department, newPassword } = body;

    if (!id || !studentId || !name || !email || !role) {
      return NextResponse.json({ error: 'ข้อมูลไม่ครบถ้วน' }, { status: 400 });
    }

    const db = getDB();
    
    const duplicate = db.prepare('SELECT id FROM users WHERE (student_id = ? OR email = ?) AND id != ?').get(studentId.trim(), email.trim(), id);
    if (duplicate) {
      return NextResponse.json({ error: 'รหัสหรืออีเมลนี้ถูกใช้งานโดยบัญชีอื่นแล้ว' }, { status: 409 });
    }

    if (newPassword && newPassword.trim().length >= 6) {
      const passwordHash = await bcrypt.hash(newPassword.trim(), 10);
      db.prepare(`
        UPDATE users 
        SET student_id = ?, name = ?, email = ?, phone = ?, role = ?, department = ?, password_hash = ?, raw_password = ?
        WHERE id = ?
      `).run(studentId.trim(), name.trim(), email.trim().toLowerCase(), phone?.trim() || null, role, department || 'วิทยาการคอมพิวเตอร์', passwordHash, newPassword.trim(), id);
    } else {
      db.prepare(`
        UPDATE users 
        SET student_id = ?, name = ?, email = ?, phone = ?, role = ?, department = ?
        WHERE id = ?
      `).run(studentId.trim(), name.trim(), email.trim().toLowerCase(), phone?.trim() || null, role, department || 'วิทยาการคอมพิวเตอร์', id);
    }

    return NextResponse.json({ message: 'แก้ไขข้อมูลผู้ใช้สำเร็จ' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// 4. DELETE: ลบผู้ใช้งาน
export async function DELETE(request: Request) {
  try {
    const admin = await checkSuperAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ไม่ระบุ ID ผู้ใช้งานที่ต้องการลบ' }, { status: 400 });
    }

    if (Number(id) === admin.userId) {
      return NextResponse.json({ error: 'ไม่สามารถลบบัญชีของตนเองที่กำลังเข้าสู่ระบบอยู่ได้' }, { status: 400 });
    }

    const db = getDB();
    db.prepare('DELETE FROM users WHERE id = ?').run(id);

    return NextResponse.json({ message: 'ลบผู้ใช้งานออกจากระบบเรียบร้อย' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
