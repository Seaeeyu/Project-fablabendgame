import { NextResponse } from 'next/server';
import getDB from '@/lib/db';
import bcrypt from 'bcryptjs';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { studentId, email, name, phone, password, role } = body;

    if (!studentId || !email || !name || !password) {
      return NextResponse.json(
        { error: 'กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' },
        { status: 400 }
      );
    }

    const assignedRole = (role === 'ADMIN' || role === 'SUPER_ADMIN') ? role : 'USER';
    const db = getDB();

    const existing = db.prepare('SELECT id, student_id, email FROM users WHERE student_id = ? OR email = ?').get(studentId.trim(), email.trim()) as { student_id: string; email: string } | undefined;

    if (existing) {
      if (existing.student_id === studentId.trim()) {
        return NextResponse.json(
          { error: 'รหัสนักศึกษา / รหัสบุคลากรนี้ มีอยู่ในระบบแล้ว' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: 'อีเมลนี้ถูกใช้งานแล้วในระบบ' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const stmt = db.prepare(`
      INSERT INTO users (student_id, email, name, phone, password_hash, raw_password, role)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(studentId.trim(), email.trim().toLowerCase(), name.trim(), phone?.trim() || null, passwordHash, password.trim(), assignedRole);

    return NextResponse.json(
      {
        message: 'สมัครสมาชิกสำเร็จเรียบร้อย',
        userId: result.lastInsertRowid,
        role: assignedRole
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'เกิดข้อผิดพลาดในการลงทะเบียน โปรดลองใหม่อีกครั้ง' },
      { status: 500 }
    );
  }
}
