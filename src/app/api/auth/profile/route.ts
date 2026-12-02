export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { verifyToken } from '@/lib/auth';
import getDB from '@/lib/db';

export async function PUT(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('fablab_token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' }, { status: 401 });
    }

    const body = await request.json();
    const {
      section, // 'name' | 'phone' | 'email' | 'department' | 'password' | 'avatar'
      name,
      phone,
      email,
      department,
      currentPassword,
      newPassword,
      avatar_url,
    } = body;

    const db = getDB();
    const currentUser = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.userId) as any;
    if (!currentUser) {
      return NextResponse.json({ error: 'ไม่พบบัญชีผู้ใช้งาน' }, { status: 404 });
    }

    // 1. แก้ไขชื่อ-นามสกุล
    if (section === 'name') {
      if (!name?.trim()) {
        return NextResponse.json({ error: 'กรุณาระบุชื่อ-นามสกุล' }, { status: 400 });
      }
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name.trim(), currentUser.id);
    }
    // 2. แก้ไขเบอร์โทรศัพท์
    else if (section === 'phone') {
      db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone?.trim() || '', currentUser.id);
    }
    // 3. แก้ไขอีเมล
    else if (section === 'email') {
      const cleanEmail = email?.trim();
      if (!cleanEmail) {
        return NextResponse.json({ error: 'กรุณาระบุอีเมล' }, { status: 400 });
      }
      const dup = db
        .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?')
        .get(cleanEmail, currentUser.id);
      if (dup) {
        return NextResponse.json({ error: 'อีเมลนี้ถูกใช้งานโดยบัญชีอื่นแล้ว' }, { status: 400 });
      }
      db.prepare('UPDATE users SET email = ? WHERE id = ?').run(cleanEmail, currentUser.id);
    }
    // 4. แก้ไขสาขาวิชา / หน่วยงาน
    else if (section === 'department') {
      if (!department?.trim()) {
        return NextResponse.json({ error: 'กรุณาระบุสาขาวิชาหรือหน่วยงาน' }, { status: 400 });
      }
      db.prepare('UPDATE users SET department = ? WHERE id = ?').run(
        department.trim(),
        currentUser.id
      );
    }
    // 5. เปลี่ยนรหัสผ่าน
    else if (section === 'password') {
      if (!currentPassword || !newPassword) {
        return NextResponse.json(
          { error: 'กรุณากรอกรหัสผ่านปัจจุบันและรหัสผ่านใหม่ให้ครบถ้วน' },
          { status: 400 }
        );
      }
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' },
          { status: 400 }
        );
      }

      const isMatch = await bcrypt.compare(currentPassword, currentUser.password_hash);
      if (!isMatch) {
        return NextResponse.json({ error: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' }, { status: 400 });
      }

      const newHash = await bcrypt.hash(newPassword, 10);
      db.prepare('UPDATE users SET password_hash = ?, raw_password = ? WHERE id = ?').run(
        newHash,
        newPassword,
        currentUser.id
      );
    }
    // 6. อัปเดตหรือลบรูปโปรไฟล์ (ไม่บังคับใส่รูป)
    else if (section === 'avatar') {
      db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(
        avatar_url || null,
        currentUser.id
      );
    } else {
      return NextResponse.json({ error: 'ไม่พบหมวดข้อมูลที่ต้องการแก้ไข' }, { status: 400 });
    }

    const updatedUser = db
      .prepare(`
        SELECT id, student_id, email, name, phone, role, department, avatar_url, created_at
        FROM users WHERE id = ?
      `)
      .get(currentUser.id) as any;

    // อัปเดตชื่อผู้ยืมใน borrow_requests ด้วยกรณีเปลี่ยนชื่อเพื่อให้ข้อมูลตรงกันทั้งระบบ
    if (section === 'name' && updatedUser?.name) {
      db.prepare('UPDATE borrow_requests SET user_name = ? WHERE user_id = ?').run(
        updatedUser.name,
        currentUser.id
      );
    }

    return NextResponse.json({
      message: 'บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว',
      user: updatedUser,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'เกิดข้อผิดพลาดในการบันทึกโปรไฟล์' }, { status: 500 });
  }
}
