import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import getDB from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('fablab_token')?.value;

    if (!token) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    const db = getDB();
    const user = db.prepare(`
      SELECT id, student_id, email, name, phone, role, department, avatar_url, created_at
      FROM users WHERE id = ?
    `).get(decoded.userId) as any;

    if (!user) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ user: null }, { status: 500 });
  }
}

export async function POST() {
  const response = NextResponse.json({ message: 'ออกจากระบบสำเร็จ' });
  response.cookies.set('fablab_token', '', {
    httpOnly: true,
    path: '/',
    maxAge: 0
  });
  return response;
}
