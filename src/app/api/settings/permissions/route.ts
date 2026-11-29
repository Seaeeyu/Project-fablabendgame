export const dynamic = 'force-dynamic';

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

// รายการหน้าจอเมนูทั้งหมดในระบบ FabLab
export const DEFAULT_MENU_PERMISSIONS = {
  // เมนูของ User (นักศึกษา)
  'user_reserve': { label: 'จองยืมอุปกรณ์ล่วงหน้า (User)', roles: ['USER', 'SUPER_ADMIN'] },
  'user_return': { label: 'การคืนอุปกรณ์ (User)', roles: ['USER', 'SUPER_ADMIN'] },
  'user_history': { label: 'ประวัติการยืม-คืน (User)', roles: ['USER', 'SUPER_ADMIN'] },
  'user_report': { label: 'แจ้งอุปกรณ์ชำรุด/มีปัญหา (User)', roles: ['USER', 'ADMIN', 'SUPER_ADMIN'] },
  'user_catalog': { label: 'รายการอุปกรณ์ทั้งหมด (User)', roles: ['ADMIN', 'SUPER_ADMIN'] },

  // เมนูของ Admin (เจ้าหน้าที่)
  'admin_approvals': { label: 'อนุมัติคำขอยืม (Admin)', roles: ['ADMIN', 'SUPER_ADMIN'] },
  'admin_handover': { label: 'ส่งมอบ - รับคืน (Admin)', roles: ['ADMIN', 'SUPER_ADMIN'] },
  'admin_equipment': { label: 'จัดการข้อมูล & QR Code (Admin)', roles: ['ADMIN', 'SUPER_ADMIN'] },
  'admin_damaged': { label: 'แจ้งชำรุด / เกินกำหนด (Admin)', roles: ['ADMIN', 'SUPER_ADMIN'] },

  // เมนูของ Super Admin (อาจารย์)
  'super_dashboard': { label: 'Dashboard สรุปภาพรวม (Super Admin)', roles: ['SUPER_ADMIN'] },
  'super_policy': { label: 'นโยบายระบบ (Super Admin)', roles: ['SUPER_ADMIN'] },
  'super_roles': { label: 'จัดการสิทธิ์ผู้ใช้งาน RBAC (Super Admin)', roles: ['SUPER_ADMIN'] },
};

// GET: ดึงสิทธิ์การเข้าถึงเมนูของแต่ละ Role
export async function GET() {
  try {
    const db = getDB();
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('menu_permissions') as { value: string } | undefined;

    let permissions = DEFAULT_MENU_PERMISSIONS;
    if (row && row.value) {
      try {
        const parsed = JSON.parse(row.value);
        // Ensure new keys like user_return exist even if old json is loaded
        permissions = {
          ...DEFAULT_MENU_PERMISSIONS,
          ...parsed,
        };
        // Ensure user_return is initialized if missing in saved json
        if (!permissions.user_return) {
          permissions.user_return = DEFAULT_MENU_PERMISSIONS.user_return;
        }
      } catch {
        // fallback
      }
    }

    return NextResponse.json(
      { permissions },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        },
      }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST: บันทึกสิทธิ์การเข้าถึงเมนูของแต่ละ Role
export async function POST(request: Request) {
  try {
    const admin = await checkSuperAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง (สำหรับผู้ดูแลสูงสุดเท่านั้น)' }, { status: 403 });
    }

    const body = await request.json();
    const { permissions } = body;

    const db = getDB();
    db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `).run('menu_permissions', JSON.stringify(permissions));

    return NextResponse.json({ message: 'บันทึกสิทธิ์การเข้าถึงเมนูสำเร็จเรียบร้อย' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
