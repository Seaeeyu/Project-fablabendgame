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

    const search = (searchParams.get('search') || '').trim().toLowerCase();
    const status = searchParams.get('status') || 'ALL';
    const category = searchParams.get('category') || 'ALL';
    const itemType = searchParams.get('item_type') || 'ALL';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.max(1, parseInt(searchParams.get('limit') || '10', 10));
    const offset = (page - 1) * limit;

    // 1. ดึงข้อมูลอุปกรณ์ทั้งหมดเพื่อนำมาคำนวณและซิงค์กับข้อมูลจริง
    const allEquipment = db.prepare('SELECT * FROM equipment ORDER BY id ASC').all() as any[];

    // 2. ดึงข้อมูลการยืมที่กำลังใช้งานอยู่จริง (status = 'BORROWED')
    const activeBorrows = db
      .prepare("SELECT id, request_no, title, user_name, user_student_id, equipment_id, quantity, return_date, items_json FROM borrow_requests WHERE status = 'BORROWED'")
      .all() as any[];

    const borrowMap = new Map<
      number,
      {
        qty: number;
        borrowers: Array<{
          request_id: number;
          request_no: string;
          title: string;
          user_name: string;
          user_student_id: string;
          quantity: number;
          return_date: string;
        }>;
      }
    >();

    const addBorrowEntry = (eqId: number, qty: number, req: any) => {
      if (!eqId) return;
      const cur = borrowMap.get(eqId) || { qty: 0, borrowers: [] };
      cur.qty += qty;
      cur.borrowers.push({
        request_id: req.id,
        request_no: req.request_no,
        title: req.title || '',
        user_name: req.user_name || '',
        user_student_id: req.user_student_id || '',
        quantity: qty,
        return_date: req.return_date || '',
      });
      borrowMap.set(eqId, cur);
    };

    for (const req of activeBorrows) {
      let parsed: any[] = [];
      if (req.items_json) {
        try {
          const p = JSON.parse(req.items_json);
          if (Array.isArray(p)) parsed = p;
        } catch {}
      }
      if (parsed.length > 0) {
        for (const it of parsed) {
          addBorrowEntry(Number(it.equipment_id), Number(it.quantity) || 1, req);
        }
      } else if (req.equipment_id) {
        addBorrowEntry(Number(req.equipment_id), Number(req.quantity) || 1, req);
      }
    }

    // 3. ดึงข้อมูลแจ้งชำรุด/สูญหายที่ยังไม่ปิดเคสจริง
    const activeDamages = db
      .prepare("SELECT equipment_id, issue_type, quantity FROM damage_reports WHERE status IN ('OPEN', 'INVESTIGATING', 'REPAIRING') AND equipment_id IS NOT NULL")
      .all() as any[];

    const damageMap = new Map<number, { damaged_qty: number; lost_qty: number; report_count: number }>();
    for (const d of activeDamages) {
      const eqId = Number(d.equipment_id);
      if (!eqId) continue;
      const cur = damageMap.get(eqId) || { damaged_qty: 0, lost_qty: 0, report_count: 0 };
      const qty = Number(d.quantity) || 1;
      if (d.issue_type === 'LOST') {
        cur.lost_qty += qty;
      } else {
        cur.damaged_qty += qty;
      }
      cur.report_count += 1;
      damageMap.set(eqId, cur);
    }

    // 4. ผูกข้อมูลจริงเข้ากับอุปกรณ์แต่ละชิ้น
    const enrichedEquipment = allEquipment.map((eq) => {
      const b = borrowMap.get(eq.id);
      const d = damageMap.get(eq.id);
      return {
        ...eq,
        borrowed_qty: b?.qty || 0,
        active_borrowers: b?.borrowers || [],
        damaged_qty: d?.damaged_qty || 0,
        lost_qty: d?.lost_qty || 0,
        active_damage_count: d?.report_count || 0,
      };
    });

    const matchesSearchAndCategory = (eq: any) => {
      if (category !== 'ALL' && eq.category !== category) return false;
      if (search) {
        const hay = `${eq.name || ''} ${eq.code || ''} ${eq.category || ''} ${eq.location || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    };

    const matchesStatus = (eq: any, targetStatus: string) => {
      if (targetStatus === 'ALL') return true;
      if (targetStatus === 'AVAILABLE') return eq.status === 'AVAILABLE' && eq.available > 0;
      if (targetStatus === 'BORROWED') return eq.status === 'BORROWED' || eq.borrowed_qty > 0;
      if (targetStatus === 'DAMAGED') return eq.status === 'DAMAGED' || eq.damaged_qty > 0;
      if (targetStatus === 'LOST') return eq.status === 'LOST' || eq.lost_qty > 0;
      return eq.status === targetStatus;
    };

    // 5. คำนวณจำนวนจริงสำหรับตัวกรองสถานะ (ซิงค์ตาม search, category และ itemType)
    const baseForStatusCounts = enrichedEquipment.filter(
      (eq) => matchesSearchAndCategory(eq) && (itemType === 'ALL' || eq.item_type === itemType)
    );
    const statusCounts = {
      ALL: baseForStatusCounts.length,
      AVAILABLE: baseForStatusCounts.filter((eq) => matchesStatus(eq, 'AVAILABLE')).length,
      BORROWED: baseForStatusCounts.filter((eq) => matchesStatus(eq, 'BORROWED')).length,
      DAMAGED: baseForStatusCounts.filter((eq) => matchesStatus(eq, 'DAMAGED')).length,
      LOST: baseForStatusCounts.filter((eq) => matchesStatus(eq, 'LOST')).length,
      SUSPENDED: baseForStatusCounts.filter((eq) => matchesStatus(eq, 'SUSPENDED')).length,
    };

    // 6. คำนวณจำนวนจริงสำหรับแท็บประเภท (ซิงค์ตาม search, category และ status)
    const baseForTypeCounts = enrichedEquipment.filter(
      (eq) => matchesSearchAndCategory(eq) && matchesStatus(eq, status)
    );
    const itemTypeCounts = {
      ALL: baseForTypeCounts.length,
      ครุภัณฑ์: baseForTypeCounts.filter((eq) => eq.item_type === 'ครุภัณฑ์').length,
      เบิกจ่าย: baseForTypeCounts.filter((eq) => eq.item_type === 'เบิกจ่าย').length,
    };

    // 7. กรองรายการสุดท้ายและแบ่งหน้า
    const filtered = baseForStatusCounts.filter((eq) => matchesStatus(eq, status));
    const total = filtered.length;
    const items = filtered.slice(offset, offset + limit);

    return NextResponse.json(
      {
        items,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
        statusCounts,
        itemTypeCounts,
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

// PATCH /api/equipment (อัปเดตสถานะหรือจำนวนคงเหลือด่วนจากตาราง)
export async function PATCH(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth || (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN')) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการแก้ไขอุปกรณ์' }, { status: 403 });
    }

    const body = await request.json();
    const { id, status, available } = body;
    if (!id) {
      return NextResponse.json({ error: 'ต้องระบุ ID ของอุปกรณ์' }, { status: 400 });
    }

    const db = getDB();
    const existing = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id) as any;
    if (!existing) {
      return NextResponse.json({ error: 'ไม่พบอุปกรณ์ในระบบ' }, { status: 404 });
    }

    const validStatuses = ['AVAILABLE', 'BORROWED', 'DAMAGED', 'LOST', 'SUSPENDED'];
    const nextStatus = validStatuses.includes(status) ? status : existing.status;
    let nextAvailable = existing.available;
    if (available !== undefined) {
      const parsedAvail = parseInt(String(available), 10);
      if (!Number.isNaN(parsedAvail)) {
        nextAvailable = Math.max(0, Math.min(parsedAvail, existing.quantity));
      }
    }

    db.prepare(
      'UPDATE equipment SET status = ?, available = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(nextStatus, nextAvailable, id);

    const updated = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id);
    return NextResponse.json({ message: 'อัปเดตสถานะอุปกรณ์เรียบร้อย', equipment: updated });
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
