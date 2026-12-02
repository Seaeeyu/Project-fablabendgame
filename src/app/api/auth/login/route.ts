import { NextResponse } from 'next/server';
import getDB from '@/lib/db';
import bcrypt from 'bcryptjs';
import { signToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { identifier, password, rememberMe } = body;

    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'กรุณากรอกรหัสนักศึกษา/อีเมล และรหัสผ่าน' },
        { status: 400 }
      );
    }

    const db = getDB();
    const user = db.prepare(`
      SELECT id, student_id, email, name, phone, password_hash, role, department 
      FROM users 
      WHERE LOWER(student_id) = LOWER(?) OR LOWER(email) = LOWER(?)
    `).get(identifier.trim(), identifier.trim()) as {
      id: number;
      student_id: string;
      email: string;
      name: string;
      phone: string;
      password_hash: string;
      role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
      department: string;
    } | undefined;

    if (!user) {
      return NextResponse.json(
        { error: 'ไม่พบบัญชีผู้ใช้งาน หรือรหัสผ่านไม่ถูกต้อง' },
        { status: 401 }
      );
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return NextResponse.json(
        { error: 'ไม่พบบัญชีผู้ใช้งาน หรือรหัสผ่านไม่ถูกต้อง' },
        { status: 401 }
      );
    }

    const isRemember = Boolean(rememberMe);
    const token = signToken(
      {
        userId: user.id,
        studentId: user.student_id,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department,
      },
      isRemember
    );

    let redirectUrl = '/dashboard';
    if (user.role === 'ADMIN') {
      redirectUrl = '/admin';
    } else if (user.role === 'SUPER_ADMIN') {
      redirectUrl = '/super-admin';
    }

    const response = NextResponse.json({
      message: 'เข้าสู่ระบบสำเร็จ',
      user: {
        id: user.id,
        studentId: user.student_id,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department,
      },
      redirectUrl,
    });

    response.cookies.set('fablab_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      ...(isRemember ? { maxAge: 60 * 60 * 24 * 30 } : {}),
    });

    return response;
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' },
      { status: 500 }
    );
  }
}
