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

// GET /api/borrow
export async function GET(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    const status = searchParams.get('status')?.trim();

    const db = getDB();
    let query = `
      SELECT b.*, u.phone as user_phone, u.department as user_department, u.email as user_email
      FROM borrow_requests b
      LEFT JOIN users u ON b.user_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
      query += ' AND b.user_id = ?';
      params.push(auth.userId);
    }

    if (status && status !== 'ALL') {
      query += ' AND b.status = ?';
      params.push(status);
    }

    if (search) {
      query += ' AND (b.title LIKE ? OR b.request_no LIKE ? OR b.equipment_name LIKE ? OR b.purpose LIKE ? OR b.user_name LIKE ? OR b.user_student_id LIKE ? OR b.items_json LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s, s, s, s, s);
    }

    query += ' ORDER BY b.id DESC';
    const requests = db.prepare(query).all(...params);

    return NextResponse.json({ requests }, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/borrow
export async function POST(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }, { status: 401 });
    }

    const body = await request.json();
    const {
      title, // ชื่อรายการยืม/เบิก เช่น "ชุดอุปกรณ์ทำโครงงาน IoT"
      items, // อาร์เรย์ของอุปกรณ์ที่ต้องการยืม/เบิก (แบบรถเข็น Shopee)
      equipment_id,
      quantity = 1,
      borrow_date,
      return_date,
      purpose,
    } = body;

    if (!borrow_date || !return_date || !purpose?.trim()) {
      return NextResponse.json({ error: 'กรุณากรอกข้อมูลวันที่และวัตถุประสงค์ให้ครบถ้วน' }, { status: 400 });
    }

    const db = getDB();

    // จัดเตรียมรายการอุปกรณ์ที่จะทำการยืม/เบิก (รองรับทั้งหลายชิ้นแบบรถเข็น และแบบชิ้นเดียว)
    let cartItems: Array<{ equipment_id: number; quantity: number }> = [];
    if (Array.isArray(items) && items.length > 0) {
      cartItems = items.map((it: any) => ({
        equipment_id: parseInt(it.equipment_id, 10),
        quantity: Math.max(1, parseInt(it.quantity, 10) || 1),
      }));
    } else if (equipment_id) {
      cartItems = [{
        equipment_id: parseInt(equipment_id, 10),
        quantity: Math.max(1, parseInt(quantity, 10) || 1),
      }];
    }

    if (cartItems.length === 0) {
      return NextResponse.json({ error: 'กรุณาเลือกอุปกรณ์ที่ต้องการยืมอย่างน้อย 1 รายการ' }, { status: 400 });
    }

    // ตรวจสอบความถูกต้องและสต็อกของอุปกรณ์ทุกชิ้นในรถเข็น
    const detailedItems: any[] = [];
    let totalQty = 0;

    for (const item of cartItems) {
      const eq = db.prepare('SELECT * FROM equipment WHERE id = ?').get(item.equipment_id) as any;
      if (!eq) {
        return NextResponse.json({ error: `ไม่พบอุปกรณ์รหัส ID ${item.equipment_id}` }, { status: 404 });
      }
      if (item.quantity > eq.available) {
        return NextResponse.json({
          error: `อุปกรณ์ "${eq.name}" คงเหลือไม่เพียงพอ (ขอ ${item.quantity} ${eq.unit}, คงเหลือ ${eq.available} ${eq.unit})`
        }, { status: 400 });
      }

      totalQty += item.quantity;
      detailedItems.push({
        equipment_id: eq.id,
        code: eq.code,
        name: eq.name,
        quantity: item.quantity,
        unit: eq.unit,
        item_type: eq.item_type,
        category: eq.category,
        location: eq.location,
        image_url: eq.image_url,
      });
    }

    // กำหนดชื่อรายการ (Title)
    const primaryItem = detailedItems[0];
    const requestTitle = title?.trim() || (
      detailedItems.length === 1 
        ? primaryItem.name 
        : `${primaryItem.name} และอื่นๆ (${detailedItems.length} ชนิด)`
    );

    // กำหนด equipment_name สรุป
    const summaryEquipName = detailedItems.length === 1
      ? primaryItem.name
      : `${primaryItem.name} (+${detailedItems.length - 1} รายการ)`;

    // สร้างเลขที่คำขอ (Request No) เช่น BR-202611-001
    const countRow = db.prepare('SELECT COUNT(*) as count FROM borrow_requests').get() as { count: number };
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const requestNo = `BR-${dateStr}-${String(countRow.count + 1).padStart(3, '0')}`;

    const stmt = db.prepare(`
      INSERT INTO borrow_requests (
        request_no, user_id, user_name, user_student_id,
        equipment_id, equipment_code, equipment_name,
        quantity, borrow_date, return_date, purpose, status,
        title, items_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)
    `);

    const result = stmt.run(
      requestNo,
      auth.userId,
      auth.name,
      auth.studentId,
      primaryItem.equipment_id,
      primaryItem.code,
      summaryEquipName,
      totalQty,
      borrow_date,
      return_date,
      purpose.trim(),
      requestTitle,
      JSON.stringify(detailedItems)
    );

    const requestId = result.lastInsertRowid;

    // บันทึกตารางลูก borrow_request_items และตัดสต็อก/อัปเดตสถานะอุปกรณ์แต่ละชิ้น
    const insertSubItem = db.prepare(`
      INSERT INTO borrow_request_items (
        request_id, equipment_id, equipment_code, equipment_name, quantity, unit, item_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of detailedItems) {
      insertSubItem.run(
        requestId,
        item.equipment_id,
        item.code,
        item.name,
        item.quantity,
        item.unit,
        item.item_type
      );

      // ตัดจำนวนคงเหลือ และถ้าเป็นครุภัณฑ์หรือของหมด ให้ปรับสถานะเป็น BORROWED
      const currentEq = db.prepare('SELECT available, item_type, status FROM equipment WHERE id = ?').get(item.equipment_id) as any;
      const newAvailable = Math.max(0, currentEq.available - item.quantity);
      const newStatus = (currentEq.item_type === 'ครุภัณฑ์' || newAvailable === 0) ? 'BORROWED' : currentEq.status;

      db.prepare(`
        UPDATE equipment 
        SET available = ?, status = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(newAvailable, newStatus, item.equipment_id);
    }

    const created = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(requestId);

    return NextResponse.json({
      message: `ยื่นคำขอยืม "${requestTitle}" สำเร็จเรียบร้อย (${detailedItems.length} ชนิด รวม ${totalQty} ชิ้น)`,
      request: created,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PUT /api/borrow (คืนอุปกรณ์ / อนุมัติ / ปฏิเสธ / ส่งมอบ)
export async function PUT(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }, { status: 401 });
    }

    const body = await request.json();
    const { request_id, equipment_id, action, admin_note } = body;
    const db = getDB();

    // 1. อนุมัติคำขอยืม (เฉพาะ ADMIN / SUPER_ADMIN)
    if (action === 'APPROVE') {
      if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการอนุมัติคำขอ' }, { status: 403 });
      }
      if (!request_id) {
        return NextResponse.json({ error: 'กรุณาระบุรหัสคำขอ' }, { status: 400 });
      }

      db.prepare(`
        UPDATE borrow_requests 
        SET status = 'APPROVED', admin_note = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(admin_note || null, request_id);

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({ 
        message: 'อนุมัติคำขอยืมเรียบร้อยแล้ว',
        request: updated 
      });
    }

    // 2. ปฏิเสธคำขอยืม (เฉพาะ ADMIN / SUPER_ADMIN) -> คืนจำนวนสต็อกของอุปกรณ์กลับเข้าคลัง
    if (action === 'REJECT') {
      if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการปฏิเสธคำขอ' }, { status: 403 });
      }
      if (!request_id) {
        return NextResponse.json({ error: 'กรุณาระบุรหัสคำขอ' }, { status: 400 });
      }

      // คืนสต็อกอุปกรณ์
      const reqRecord = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id) as any;
      if (reqRecord) {
        const subItems = db.prepare('SELECT * FROM borrow_request_items WHERE request_id = ?').all(request_id) as any[];
        if (subItems && subItems.length > 0) {
          for (const item of subItems) {
            const eq = db.prepare('SELECT quantity, available, status FROM equipment WHERE id = ?').get(item.equipment_id) as any;
            if (eq) {
              const restoredAvailable = Math.min(eq.quantity, eq.available + item.quantity);
              const restoredStatus = (restoredAvailable > 0 && eq.status === 'BORROWED') ? 'AVAILABLE' : eq.status;
              db.prepare('UPDATE equipment SET available = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
                .run(restoredAvailable, restoredStatus, item.equipment_id);
            }
          }
        } else if (reqRecord.items_json) {
          try {
            const parsed = JSON.parse(reqRecord.items_json);
            if (Array.isArray(parsed)) {
              for (const item of parsed) {
                const eq = db.prepare('SELECT quantity, available, status FROM equipment WHERE id = ?').get(item.equipment_id) as any;
                if (eq) {
                  const restoredAvailable = Math.min(eq.quantity, eq.available + item.quantity);
                  const restoredStatus = (restoredAvailable > 0 && eq.status === 'BORROWED') ? 'AVAILABLE' : eq.status;
                  db.prepare('UPDATE equipment SET available = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
                    .run(restoredAvailable, restoredStatus, item.equipment_id);
                }
              }
            }
          } catch {}
        }
      }

      db.prepare(`
        UPDATE borrow_requests 
        SET status = 'REJECTED', admin_note = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(admin_note || 'เจ้าหน้าที่ไม่อนุมัติคำขอ', request_id);

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({ 
        message: 'ปฏิเสธคำขอยืมและคืนจำนวนคงเหลือเข้าสู่ระบบแล้ว',
        request: updated 
      });
    }

    // 3. ส่งมอบอุปกรณ์ (APPROVED -> BORROWED)
    if (action === 'HANDOVER') {
      if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการส่งมอบอุปกรณ์' }, { status: 403 });
      }
      db.prepare(`
        UPDATE borrow_requests 
        SET status = 'BORROWED', admin_note = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(admin_note || 'ส่งมอบอุปกรณ์ให้นักศึกษาแล้ว', request_id);

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({ 
        message: 'บันทึกการส่งมอบอุปกรณ์เรียบร้อยแล้ว',
        request: updated 
      });
    }

    // 4. รับคืนอุปกรณ์ (BORROWED / APPROVED -> RETURNED)
    if (action === 'RETURN') {
      if (equipment_id) {
        const eq = db.prepare('SELECT * FROM equipment WHERE id = ?').get(equipment_id) as any;
        if (eq) {
          const newAvailable = eq.quantity;
          db.prepare(`
            UPDATE equipment 
            SET available = ?, status = 'AVAILABLE', updated_at = CURRENT_TIMESTAMP 
            WHERE id = ?
          `).run(newAvailable, eq.id);
        }
      }

      if (request_id) {
        // คืนสต็อกอุปกรณ์ทุกชิ้นในคำขอ
        const reqRecord = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id) as any;
        if (reqRecord) {
          const subItems = db.prepare('SELECT * FROM borrow_request_items WHERE request_id = ?').all(request_id) as any[];
          if (subItems && subItems.length > 0) {
            for (const item of subItems) {
              const eq = db.prepare('SELECT quantity, available, status FROM equipment WHERE id = ?').get(item.equipment_id) as any;
              if (eq) {
                const restoredAvailable = Math.min(eq.quantity, eq.available + item.quantity);
                const restoredStatus = restoredAvailable > 0 ? 'AVAILABLE' : eq.status;
                db.prepare('UPDATE equipment SET available = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
                  .run(restoredAvailable, restoredStatus, item.equipment_id);
              }
            }
          }
        }

        db.prepare(`
          UPDATE borrow_requests 
          SET status = 'RETURNED', updated_at = CURRENT_TIMESTAMP 
          WHERE id = ?
        `).run(request_id);
      }

      return NextResponse.json({ message: 'คืนอุปกรณ์เรียบร้อยแล้ว' });
    }

    return NextResponse.json({ error: 'ไม่พบคำสั่งที่ระบุ' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
