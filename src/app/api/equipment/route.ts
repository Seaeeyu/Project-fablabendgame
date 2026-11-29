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

// GET /api/equipment
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || 'ALL';
    const category = searchParams.get('category') || 'ALL';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '10', 10);
    const offset = (page - 1) * limit;

    const db = getDB();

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
    const {
      code,
      name,
      category = 'วัสดุ',
      quantity = 1,
      available,
      unit = 'ชิ้น',
      location = 'ตู้เก็บอุปกรณ์ A1',
      status = 'AVAILABLE',
      description = '',
      image_url = '',
    } = body;

    if (!code || !name) {
      return NextResponse.json({ error: 'กรุณากรอกรหัสและชื่ออุปกรณ์' }, { status: 400 });
    }

    const db = getDB();

    // Check duplicate code
    const existing = db.prepare('SELECT id FROM equipment WHERE code = ?').get(code);
    if (existing) {
      return NextResponse.json({ error: `รหัสอุปกรณ์ ${code} มีอยู่ในระบบแล้ว` }, { status: 400 });
    }

    const qty = parseInt(quantity, 10) || 1;
    const avail = available !== undefined ? parseInt(available, 10) : qty;

    const stmt = db.prepare(`
      INSERT INTO equipment (code, name, category, quantity, available, unit, location, status, description, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      code.trim(),
      name.trim(),
      category.trim(),
      qty,
      avail,
      unit.trim(),
      location.trim(),
      status,
      description.trim(),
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
      category,
      quantity,
      available,
      unit,
      location,
      status,
      description,
      image_url,
    } = body;

    if (!id || !code || !name) {
      return NextResponse.json({ error: 'ข้อมูลไม่ครบถ้วน' }, { status: 400 });
    }

    const db = getDB();

    // Check duplicate code with another id
    const existing = db.prepare('SELECT id FROM equipment WHERE code = ? AND id != ?').get(code, id);
    if (existing) {
      return NextResponse.json({ error: `รหัสอุปกรณ์ ${code} ถูกใช้งานแล้วโดยอุปกรณ์อื่น` }, { status: 400 });
    }

    const stmt = db.prepare(`
      UPDATE equipment
      SET code = ?, name = ?, category = ?, quantity = ?, available = ?, unit = ?, location = ?, status = ?, description = ?, image_url = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    stmt.run(
      code.trim(),
      name.trim(),
      category.trim(),
      parseInt(quantity, 10),
      parseInt(available, 10),
      unit.trim(),
      location.trim(),
      status,
      description ? description.trim() : '',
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
