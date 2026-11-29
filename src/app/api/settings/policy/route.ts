import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import getDB from '@/lib/db';

async function checkSuperAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get('fablab_token')?.value;
  if (!token) return null;
  const decoded = verifyToken(token);
  if (!decoded || decoded.role !== 'SUPER_ADMIN') return null;
  return decoded;
}

// GET: ดึงค่านโยบายระบบปัจจุบัน
export async function GET() {
  try {
    const db = getDB();
    const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
    
    const settingsMap: Record<string, string> = {};
    rows.forEach((r) => {
      settingsMap[r.key] = r.value;
    });

    // Default policy values if not set
    const policy = {
      finePerDay: settingsMap['finePerDay'] || '50',
      maxBorrowDays: settingsMap['maxBorrowDays'] || '14',
      bankName: settingsMap['bankName'] || 'ธนาคารกรุงไทย (Krungthai)',
      accountNumber: settingsMap['accountNumber'] || '012-3-45678-9',
      accountName: settingsMap['accountName'] || 'คณะวิทยาศาสตร์และเทคโนโลยี มทร.ธัญบุรี',
      status: settingsMap['policyStatus'] || 'Active'
    };

    return NextResponse.json({ policy });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST/PUT: บันทึกการแก้ไขนโยบายระบบ
export async function POST(request: Request) {
  try {
    const admin = await checkSuperAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง (สำหรับผู้ดูแลสูงสุดเท่านั้น)' }, { status: 403 });
    }

    const body = await request.json();
    const { finePerDay, maxBorrowDays, bankName, accountNumber, accountName } = body;

    const db = getDB();
    const upsert = db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `);

    const updateMany = db.transaction(() => {
      if (finePerDay !== undefined) upsert.run('finePerDay', String(finePerDay));
      if (maxBorrowDays !== undefined) upsert.run('maxBorrowDays', String(maxBorrowDays));
      if (bankName !== undefined) upsert.run('bankName', String(bankName));
      if (accountNumber !== undefined) upsert.run('accountNumber', String(accountNumber));
      if (accountName !== undefined) upsert.run('accountName', String(accountName));
      upsert.run('policyStatus', 'Active');
    });

    updateMany();

    return NextResponse.json({ message: 'บันทึกนโยบายระบบสำเร็จเรียบร้อย' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
