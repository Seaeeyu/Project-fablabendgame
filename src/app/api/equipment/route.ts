export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import getDB from '@/lib/db';

async function getAuthUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('fablab_token')?.value;
  if (!token) return null;
  return verifyToken(token);
}

// ฟังก์ชันสร้างรหัสอุปกรณ์อัตโนมัติตาม วันที่ เดือน ปี เวลา ชั่วโมง นาที วินาที (DDMMYYYYHHmmss)
export function generateTimestampCode(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const d = pad(date.getDate());
  const m = pad(date.getMonth() + 1);
  const y = date.getFullYear();
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${d}${m}${y}${hh}${mm}${ss}`;
}

export function getNextEquipmentCode(db?: any): string {
  const code = generateTimestampCode(new Date());
  if (!db) return code;
  let finalCode = code;
  let counter = 1;
  while (db.prepare('SELECT id FROM equipment WHERE code = ?').get(finalCode)) {
    finalCode = `${code}_${counter}`;
    counter++;
  }
  return finalCode;
}

// GET /api/equipment
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const db = getDB();

    // กรณีขอรหัสอุปกรณ์ถัดไปเพื่อนำไปแสดงผลในฟอร์มอัตโนมัติ
    if (searchParams.get('action') === 'next_code') {
      return NextResponse.json({
        nextCode: getNextEquipmentCode(db),
      }, {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      });
    }

    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || 'ALL';
    const category = searchParams.get('category') || 'ALL';
    const itemType = searchParams.get('item_type') || 'ALL';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '10', 10);
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM equipment WHERE 1=1';
    const params: any[] = [];

    if (search.trim()) {
      query += ' AND (name LIKE ? OR code LIKE ? OR category LIKE ? OR location LIKE ?)';
      const s = `%${search.trim()}%`;
      params.push(s, s, s, s);
    }

    if (status !== 'ALL') {
      query += ' AND status = ?';
      params.push(status);
    }

    if (category !== 'ALL') {
      query += ' AND category = ?';
      params.push(category);
    }

    if (itemType !== 'ALL') {
      query += ' AND item_type = ?';
      params.push(itemType);
    }

    // Count total
    const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as total');
    const totalRow = db.prepare(countQuery).get(...params) as { total: number };
    const total = totalRow.total;

    // Get paginated rows
    query += ' ORDER BY id ASC LIMIT ? OFFSET ?';
    params.push(limit, offset);
    const items = db.prepare(query).all(...params);

    return NextResponse.json(
      {
        items,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
        nextCode: getNextEquipmentCode(db),
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/equipment
export async function POST(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth || (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN')) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการเพิ่มอุปกรณ์' }, { status: 403 });
    }

    const body = await request.json();
    const db = getDB();

    const {
      name,
      item_type = 'เบิกจ่าย',
      category = 'วัสดุ',
      quantity = 1,
      available,
      unit = 'ชิ้น',
      location = 'ตู้เก็บอุปกรณ์ A1',
      status = 'AVAILABLE',
      description = '',
      purchase_date = '',
      image_url = '',
    } = body;

    // ถ้ารหัสว่าง ให้สร้างอัตโนมัติตามลำดับถัดไป
    const code = (body.code && body.code.trim()) ? body.code.trim() : getNextEquipmentCode(db);

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'กรุณากรอกชื่ออุปกรณ์' }, { status: 400 });
    }

    // Check duplicate code
    const existing = db.prepare('SELECT id FROM equipment WHERE code = ?').get(code);
    if (existing) {
      return NextResponse.json({ error: `รหัสอุปกรณ์ ${code} มีอยู่ในระบบแล้ว` }, { status: 400 });
    }

    // กฎ: ครุภัณฑ์ 1 ID = 1 ชิ้น, เบิกจ่าย 1 ID = หลายชิ้น
    const isDurable = item_type === 'ครุภัณฑ์';
    const qty = isDurable ? 1 : (parseInt(quantity, 10) || 1);
    const avail = isDurable ? 1 : (available !== undefined ? parseInt(available, 10) : qty);

    const stmt = db.prepare(`
      INSERT INTO equipment (code, name, item_type, category, quantity, available, unit, location, status, description, purchase_date, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      code,
      name.trim(),
      item_type,
      category.trim(),
      qty,
      avail,
      unit.trim(),
      location.trim(),
      status,
      description.trim(),
      purchase_date ? purchase_date.trim() : '',
      image_url.trim()
    );

    const created = db.prepare('SELECT * FROM equipment WHERE id = ?').get(result.lastInsertRowid);

    return NextResponse.json({ message: 'เพิ่มอุปกรณ์ใหม่สำเร็จ', equipment: created });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PUT /api/equipment
export async function PUT(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth || (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN')) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการแก้ไขอุปกรณ์' }, { status: 403 });
    }

    const body = await request.json();
    const {
      id,
      code,
      name,
      item_type = 'เบิกจ่าย',
      category,
      quantity,
      available,
      unit,
      location,
      status,
      description,
      purchase_date,
      image_url,
    } = body;

    if (!id || !name) {
      return NextResponse.json({ error: 'ข้อมูลไม่ครบถ้วน' }, { status: 400 });
    }

    const db = getDB();

    // ตรวจสอบอุปกรณ์เดิมในระบบ และคงรหัสอุปกรณ์เดิมเสมอ (ห้ามเปลี่ยนไอดีและ QR Code เมื่อแก้ไข)
    const existing = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id) as any;
    if (!existing) {
      return NextResponse.json({ error: 'ไม่พบอุปกรณ์ที่ต้องการแก้ไข' }, { status: 404 });
    }
    const fixedCode = existing.code;

    // กฎ: ครุภัณฑ์ 1 ID = 1 ชิ้น, เบิกจ่าย 1 ID = หลายชิ้น
    const isDurable = item_type === 'ครุภัณฑ์';
    const finalQty = isDurable ? 1 : parseInt(quantity, 10);
    const finalAvail = isDurable ? Math.min(parseInt(available, 10) || 1, 1) : parseInt(available, 10);

    const stmt = db.prepare(`
      UPDATE equipment
      SET code = ?, name = ?, item_type = ?, category = ?, quantity = ?, available = ?, unit = ?, location = ?, status = ?, description = ?, purchase_date = ?, image_url = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    stmt.run(
      fixedCode,
      name.trim(),
      item_type,
      category.trim(),
      finalQty,
      finalAvail,
      unit.trim(),
      location.trim(),
      status,
      description ? description.trim() : '',
      purchase_date ? purchase_date.trim() : '',
      image_url ? image_url.trim() : '',
      id
    );

    const updated = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id);

    return NextResponse.json({ message: 'บันทึกการแก้ไขอุปกรณ์เรียบร้อย', equipment: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE /api/equipment
export async function DELETE(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth || (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN')) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการลบอุปกรณ์' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ต้องระบุ ID ของอุปกรณ์' }, { status: 400 });
    }

    const db = getDB();
    const result = db.prepare('DELETE FROM equipment WHERE id = ?').run(id);

    if (result.changes === 0) {
      return NextResponse.json({ error: 'ไม่พบอุปกรณ์ที่ต้องการลบ' }, { status: 404 });
    }

    return NextResponse.json({ message: 'ลบอุปกรณ์เรียบร้อยแล้ว' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
