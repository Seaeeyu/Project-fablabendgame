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

    // สร้างเลขที่คำขอ (Request No) เช่น BR-20261202-001 โดยไม่ซ้ำแม้เคยลบรายการเก่าออกไป
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const maxRow = db
      .prepare('SELECT COALESCE(MAX(id), 0) as maxId FROM borrow_requests')
      .get() as { maxId: number };
    let seqRow: { seq?: number } | undefined;
    try {
      seqRow = db
        .prepare("SELECT seq FROM sqlite_sequence WHERE name = 'borrow_requests'")
        .get() as { seq?: number } | undefined;
    } catch {
      // ignore if sqlite_sequence not initialized
    }
    let nextNum = Math.max(maxRow.maxId, seqRow?.seq || 0) + 1;
    let requestNo = `BR-${dateStr}-${String(nextNum).padStart(3, '0')}`;
    while (db.prepare('SELECT 1 FROM borrow_requests WHERE request_no = ?').get(requestNo)) {
      nextNum++;
      requestNo = `BR-${dateStr}-${String(nextNum).padStart(3, '0')}`;
    }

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
    const {
      request_id,
      equipment_id,
      action,
      admin_note,
      prep_status,
      prepared_items,
      proposed_borrow_date,
      proposed_return_date,
      reschedule_note,
      decision,
      counter_borrow_date,
      counter_return_date,
      user_note,
      return_appointment_date,
      proposed_return_appt,
      counter_return_appt,
      return_note,
      returned_items,
    } = body;
    const db = getDB();

    // 1. อนุมัติคำขอยืมตามเวลาที่ตกลงกัน (เฉพาะ ADMIN / SUPER_ADMIN)
    if (action === 'APPROVE') {
      if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการอนุมัติคำขอ' }, { status: 403 });
      }
      if (!request_id) {
        return NextResponse.json({ error: 'กรุณาระบุรหัสคำขอ' }, { status: 400 });
      }

      db.prepare(`
        UPDATE borrow_requests 
        SET status = 'APPROVED',
            prep_status = 'NONE',
            reschedule_status = 'NONE',
            proposed_borrow_date = NULL,
            proposed_return_date = NULL,
            admin_note = ?,
            updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(admin_note || null, request_id);

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({ 
        message: 'อนุมัติคำขอยืมเรียบร้อยแล้ว',
        request: updated 
      });
    }

    // 1.2 Admin ขอเปลี่ยนวัน-เวลานัดรับ หรือ วัน-เวลาส่งคืน ส่งกลับให้ User เจ้าของรายการยืนยัน
    if (action === 'PROPOSE_SCHEDULE') {
      if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการเสนอเปลี่ยนเวลานัดหมาย' }, { status: 403 });
      }
      if (!request_id || !proposed_borrow_date || !proposed_return_date) {
        return NextResponse.json({ error: 'กรุณาระบุวัน-เวลานัดรับและกำหนดส่งคืนใหม่ให้ครบถ้วน' }, { status: 400 });
      }

      const noteMsg =
        reschedule_note?.trim() ||
        admin_note?.trim() ||
        'เจ้าหน้าที่ไม่สะดวกในวัน-เวลาเดิม จึงขอเสนอเปลี่ยนเวลานัดรับ/ส่งคืนใหม่ กรุณากดยืนยัน';

      db.prepare(`
        UPDATE borrow_requests
        SET status = 'PENDING',
            reschedule_status = 'PENDING_USER',
            proposed_borrow_date = ?,
            proposed_return_date = ?,
            reschedule_note = ?,
            admin_note = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        proposed_borrow_date.trim(),
        proposed_return_date.trim(),
        noteMsg,
        noteMsg,
        request_id
      );

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({
        message: 'ส่งคำขอเปลี่ยนเวลานัดรับ-ส่งคืนกลับไปยังผู้ยื่นคำขอเรียบร้อยแล้ว',
        request: updated,
      });
    }

    // 1.3 User เจ้าของรายการตอบรับ/เสนอเวลาใหม่/ยกเลิก เมื่อ Admin ขอเลื่อนเวลา
    if (action === 'RESPOND_SCHEDULE') {
      if (!request_id || !decision) {
        return NextResponse.json({ error: 'ข้อมูลการตอบรับไม่ครบถ้วน' }, { status: 400 });
      }

      const reqRecord = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id) as any;
      if (!reqRecord) {
        return NextResponse.json({ error: 'ไม่พบรายการคำขอยืมนี้' }, { status: 404 });
      }

      // ตรวจสอบสิทธิ์ว่าเป็นเจ้าของรายการคำขอนี้จริง
      if (Number(reqRecord.user_id) !== Number(auth.userId)) {
        return NextResponse.json({ error: 'เฉพาะเจ้าของรายการคำขอยืมนี้เท่านั้นที่สามารถยืนยันเวลานัดหมายได้' }, { status: 403 });
      }

      if (decision === 'ACCEPT') {
        const finalBorrow = reqRecord.proposed_borrow_date || reqRecord.borrow_date;
        const finalReturn = reqRecord.proposed_return_date || reqRecord.return_date;
        const confirmNote = `ผู้ยืมยืนยันเวลานัดหมายใหม่แล้ว (นัดรับ: ${finalBorrow}, ส่งคืน: ${finalReturn})`;

        db.prepare(`
          UPDATE borrow_requests
          SET borrow_date = ?,
              return_date = ?,
              status = 'APPROVED',
              prep_status = 'NONE',
              reschedule_status = 'CONFIRMED_BY_USER',
              proposed_borrow_date = NULL,
              proposed_return_date = NULL,
              admin_note = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(finalBorrow, finalReturn, confirmNote, request_id);

        const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
        return NextResponse.json({
          message: 'ยืนยันเวลานัดรับ-ส่งคืนใหม่เรียบร้อยแล้ว คำขอของคุณได้รับการอนุมัติทันที',
          request: updated,
        });
      }

      if (decision === 'COUNTER') {
        if (!counter_borrow_date || !counter_return_date) {
          return NextResponse.json({ error: 'กรุณาระบุวัน-เวลานัดรับและส่งคืนที่คุณสะดวก' }, { status: 400 });
        }
        const counterMsg = user_note?.trim()
          ? `ผู้ยืมขอเสนอเวลาใหม่: ${user_note.trim()}`
          : `ผู้ยืมขอเสนอเวลานัดรับใหม่เป็น ${counter_borrow_date} และส่งคืน ${counter_return_date}`;

        db.prepare(`
          UPDATE borrow_requests
          SET borrow_date = ?,
              return_date = ?,
              status = 'PENDING',
              reschedule_status = 'USER_COUNTERED',
              proposed_borrow_date = NULL,
              proposed_return_date = NULL,
              reschedule_note = ?,
              admin_note = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(counter_borrow_date.trim(), counter_return_date.trim(), counterMsg, counterMsg, request_id);

        const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
        return NextResponse.json({
          message: 'ส่งข้อเสนอวัน-เวลาใหม่กลับไปให้เจ้าหน้าที่ตรวจสอบแล้ว',
          request: updated,
        });
      }

      if (decision === 'CANCEL') {
        // คืนสต็อกอุปกรณ์กลับเข้าคลังเมื่อผู้ยืมขอยกเลิกรายการ
        const subItems = db.prepare('SELECT * FROM borrow_request_items WHERE request_id = ?').all(request_id) as any[];
        if (subItems && subItems.length > 0) {
          for (const item of subItems) {
            const eq = db.prepare('SELECT quantity, available, status FROM equipment WHERE id = ?').get(item.equipment_id) as any;
            if (eq) {
              const restoredAvailable = Math.min(eq.quantity, eq.available + item.quantity);
              const restoredStatus = restoredAvailable > 0 && eq.status === 'BORROWED' ? 'AVAILABLE' : eq.status;
              db.prepare('UPDATE equipment SET available = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
                .run(restoredAvailable, restoredStatus, item.equipment_id);
            }
          }
        }

        db.prepare(`
          UPDATE borrow_requests
          SET status = 'REJECTED',
              reschedule_status = 'DECLINED_BY_USER',
              proposed_borrow_date = NULL,
              proposed_return_date = NULL,
              admin_note = 'ผู้ยืมขอยกเลิกคำขอเนื่องจากไม่สะดวกในเวลานัดหมายใหม่',
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(request_id);

        const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
        return NextResponse.json({
          message: 'ยกเลิกคำขอยืมและคืนจำนวนอุปกรณ์กลับเข้าคลังเรียบร้อยแล้ว',
          request: updated,
        });
      }

      return NextResponse.json({ error: 'รูปแบบการตอบรับไม่ถูกต้อง' }, { status: 400 });
    }

    // 1.5 จัดเตรียมอุปกรณ์ & สแกน QR Code ยืนยัน (เฉพาะ ADMIN / SUPER_ADMIN)
    if (action === 'PREPARE') {
      if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการจัดเตรียมอุปกรณ์' }, { status: 403 });
      }
      if (!request_id) {
        return NextResponse.json({ error: 'กรุณาระบุรหัสคำขอ' }, { status: 400 });
      }

      const validPrepStatus =
        prep_status === 'READY' || prep_status === 'PARTIAL' || prep_status === 'NONE'
          ? prep_status
          : 'PARTIAL';

      const preparedJson = prepared_items ? JSON.stringify(prepared_items) : null;
      const noteToSave =
        admin_note !== undefined
          ? admin_note
          : validPrepStatus === 'READY'
          ? 'จัดเตรียมอุปกรณ์ครบถ้วนทุกชิ้นแล้ว นักศึกษาสามารถมารับอุปกรณ์ได้ตามเวลานัดหมาย'
          : undefined;

      if (noteToSave !== undefined) {
        db.prepare(`
          UPDATE borrow_requests
          SET prep_status = ?, prepared_items_json = ?, admin_note = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(validPrepStatus, preparedJson, noteToSave, request_id);
      } else {
        db.prepare(`
          UPDATE borrow_requests
          SET prep_status = ?, prepared_items_json = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(validPrepStatus, preparedJson, request_id);
      }

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({
        message:
          validPrepStatus === 'READY'
            ? 'ยืนยันการจัดเตรียมอุปกรณ์ครบถ้วนเรียบร้อยแล้ว'
            : 'บันทึกความคืบหน้าการจัดเตรียมอุปกรณ์แล้ว',
        request: updated,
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

    // 4. ระบบการแจ้งคืน & ตรวจรับคืนอุปกรณ์ (Return Inspection & Approval Workflow)
    // 4.1 ผู้ยืมกดยื่นแจ้งส่งคืนอุปกรณ์ พร้อมระบุวัน-เวลานัดคืน
    if (action === 'REQUEST_RETURN') {
      if (!request_id) {
        return NextResponse.json({ error: 'กรุณาระบุรหัสคำขอยืม' }, { status: 400 });
      }
      const reqRecord = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id) as any;
      if (!reqRecord) {
        return NextResponse.json({ error: 'ไม่พบรายการคำขอยืม' }, { status: 404 });
      }
      if (Number(reqRecord.user_id) !== Number(auth.userId)) {
        return NextResponse.json({ error: 'เฉพาะเจ้าของรายการยืมนี้เท่านั้นที่สามารถกดแจ้งคืนได้' }, { status: 403 });
      }

      db.prepare(`
        UPDATE borrow_requests
        SET return_req_status = 'PENDING_INSPECTION',
            return_appointment_date = ?,
            proposed_return_appt = NULL,
            return_note = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        return_appointment_date?.trim() || null,
        return_note?.trim() || null,
        request_id
      );

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({
        message: 'ส่งแจ้งนัดคืนอุปกรณ์เรียบร้อยแล้ว กรุณานำอุปกรณ์มาส่งมอบให้เจ้าหน้าที่ตรวจสอบตามเวลานัดหมาย',
        request: updated,
      });
    }

    // 4.15 Admin กดยืนยันเวลานัดคืน -> ย้ายเข้าสู่หมวด "รอส่งมอบอุปกรณ์" (WAITING_DROP_OFF)
    if (action === 'APPROVE_RETURN_REQUEST') {
      if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการอนุมัติรับเรื่องคืน' }, { status: 403 });
      }
      if (!request_id) {
        return NextResponse.json({ error: 'กรุณาระบุรหัสคำขอ' }, { status: 400 });
      }

      db.prepare(`
        UPDATE borrow_requests
        SET return_req_status = 'WAITING_DROP_OFF',
            proposed_return_appt = NULL,
            return_note = COALESCE(?, return_note),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(admin_note?.trim() || return_note?.trim() || null, request_id);

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({
        message: 'ยืนยันเวลานัดคืนแล้ว รายการย้ายไปยังหมวด "รอส่งมอบอุปกรณ์"',
        request: updated,
      });
    }

    // 4.18 เมื่อผู้ใช้นำอุปกรณ์มาส่งตามเวลาแล้ว Admin กดยืนยันว่าได้รับอุปกรณ์แล้ว -> ย้ายเข้าสู่ "ตรวจสอบสภาพอุปกรณ์" (INSPECTING)
    if (action === 'CONFIRM_RETURN_RECEIVED') {
      if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการยืนยันรับมอบอุปกรณ์' }, { status: 403 });
      }
      if (!request_id) {
        return NextResponse.json({ error: 'กรุณาระบุรหัสคำขอ' }, { status: 400 });
      }

      db.prepare(`
        UPDATE borrow_requests
        SET return_req_status = 'INSPECTING',
            return_note = COALESCE(?, return_note),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(admin_note?.trim() || return_note?.trim() || null, request_id);

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({
        message: 'ยืนยันได้รับอุปกรณ์แล้ว รายการย้ายไปยังหมวด "ตรวจสอบสภาพอุปกรณ์"',
        request: updated,
      });
    }

    // 4.2 Admin ขอเปลี่ยนวัน-เวลานัดรับคืน ส่งกลับให้ผู้ยืมยืนยัน
    if (action === 'PROPOSE_RETURN_SCHEDULE') {
      if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการเสนอเวลานัดคืนใหม่' }, { status: 403 });
      }
      if (!request_id || !proposed_return_appt) {
        return NextResponse.json({ error: 'กรุณาระบุวัน-เวลานัดคืนใหม่ให้ครบถ้วน' }, { status: 400 });
      }

      const noteMsg =
        return_note?.trim() ||
        admin_note?.trim() ||
        `เจ้าหน้าที่ขอปรับเปลี่ยนเวลานัดรับคืนเป็น ${proposed_return_appt} กรุณากดยืนยัน`;

      db.prepare(`
        UPDATE borrow_requests
        SET return_req_status = 'RESCHEDULE_RETURN',
            proposed_return_appt = ?,
            return_note = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(proposed_return_appt.trim(), noteMsg, request_id);

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({
        message: 'ส่งข้อเสนอเวลานัดรับคืนใหม่กลับไปยังผู้ยืมเรียบร้อยแล้ว',
        request: updated,
      });
    }

    // 4.3 ผู้ยืมตอบรับเวลานัดคืนใหม่ที่ Admin เสนอมา
    if (action === 'RESPOND_RETURN_SCHEDULE') {
      if (!request_id || !decision) {
        return NextResponse.json({ error: 'ข้อมูลไม่ครบถ้วน' }, { status: 400 });
      }
      const reqRecord = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id) as any;
      if (!reqRecord) {
        return NextResponse.json({ error: 'ไม่พบรายการคำขอ' }, { status: 404 });
      }
      if (Number(reqRecord.user_id) !== Number(auth.userId)) {
        return NextResponse.json({ error: 'เฉพาะเจ้าของรายการเท่านั้นที่สามารถตอบรับเวลานัดคืนได้' }, { status: 403 });
      }

      if (decision === 'ACCEPT') {
        const finalAppt = reqRecord.proposed_return_appt || reqRecord.return_appointment_date;
        db.prepare(`
          UPDATE borrow_requests
          SET return_appointment_date = ?,
              proposed_return_appt = NULL,
              return_req_status = 'WAITING_DROP_OFF',
              return_note = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(finalAppt, `ผู้ยืมยืนยันเวลานัดคืนใหม่ (${finalAppt}) แล้ว`, request_id);

        const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
        return NextResponse.json({
          message: 'ยืนยันเวลานัดส่งคืนใหม่เรียบร้อยแล้ว',
          request: updated,
        });
      }

      if (decision === 'COUNTER') {
        if (!counter_return_appt) {
          return NextResponse.json({ error: 'กรุณาระบุวัน-เวลานัดคืนที่สะดวก' }, { status: 400 });
        }
        db.prepare(`
          UPDATE borrow_requests
          SET return_appointment_date = ?,
              proposed_return_appt = NULL,
              return_req_status = 'PENDING_INSPECTION',
              return_note = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(
          counter_return_appt.trim(),
          user_note?.trim() || `ผู้ยืมขอเสนอเวลานัดคืนเป็น ${counter_return_appt.trim()}`,
          request_id
        );

        const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
        return NextResponse.json({
          message: 'ส่งเวลานัดคืนใหม่ให้เจ้าหน้าที่เรียบร้อยแล้ว',
          request: updated,
        });
      }
    }

    // 4.4 บันทึกความคืบหน้าการสแกนตรวจรับคืนชั่วคราว (เฉพาะ ADMIN / SUPER_ADMIN)
    if (action === 'SAVE_RETURN_PROGRESS') {
      if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์ดำเนินการ' }, { status: 403 });
      }
      if (!request_id) {
        return NextResponse.json({ error: 'กรุณาระบุรหัสคำขอ' }, { status: 400 });
      }

      db.prepare(`
        UPDATE borrow_requests
        SET return_req_status = 'PARTIAL_CHECK',
            returned_items_json = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(returned_items ? JSON.stringify(returned_items) : null, request_id);

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({
        message: 'บันทึกความคืบหน้าการตรวจรับคืนอุปกรณ์เรียบร้อยแล้ว',
        request: updated,
      });
    }

    // 4.5 ยืนยันอนุมัติการรับคืนเสร็จสิ้น พร้อมตรวจสภาพ คืนสต็อก และบันทึกแจ้งชำรุด/สูญหาย
    if (action === 'COMPLETE_RETURN' || action === 'RETURN') {
      if (action === 'COMPLETE_RETURN' && auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'เฉพาะเจ้าหน้าที่เท่านั้นที่สามารถอนุมัติรับคืนอุปกรณ์ได้' }, { status: 403 });
      }

      if (equipment_id && !request_id) {
        const eq = db.prepare('SELECT * FROM equipment WHERE id = ?').get(equipment_id) as any;
        if (eq) {
          db.prepare(`
            UPDATE equipment 
            SET available = ?, status = 'AVAILABLE', updated_at = CURRENT_TIMESTAMP 
            WHERE id = ?
          `).run(eq.quantity, eq.id);
        }
        return NextResponse.json({ message: 'คืนอุปกรณ์เรียบร้อยแล้ว' });
      }

      if (!request_id) {
        return NextResponse.json({ error: 'กรุณาระบุรหัสคำขอ' }, { status: 400 });
      }

      const reqRecord = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id) as any;
      if (!reqRecord) {
        return NextResponse.json({ error: 'ไม่พบรายการคำขอยืม' }, { status: 404 });
      }
      if (reqRecord.status === 'RETURNED') {
        return NextResponse.json({ error: 'รายการนี้ได้รับการอนุมัติรับคืนไปแล้ว' }, { status: 400 });
      }

      // รวบรวมรายการอุปกรณ์ในคำขอ
      let itemList: any[] = [];
      if (reqRecord.items_json) {
        try {
          const parsed = JSON.parse(reqRecord.items_json);
          if (Array.isArray(parsed) && parsed.length > 0) itemList = parsed;
        } catch {}
      }
      if (itemList.length === 0) {
        const subItems = db.prepare('SELECT * FROM borrow_request_items WHERE request_id = ?').all(request_id) as any[];
        if (subItems && subItems.length > 0) {
          itemList = subItems.map((s) => ({
            equipment_id: s.equipment_id,
            code: s.equipment_code,
            name: s.equipment_name,
            quantity: s.quantity,
            item_type: s.item_type,
          }));
        } else {
          itemList = [
            {
              equipment_id: reqRecord.equipment_id,
              code: reqRecord.equipment_code,
              name: reqRecord.equipment_name,
              quantity: reqRecord.quantity || 1,
            },
          ];
        }
      }

      const insertDamage = db.prepare(`
        INSERT INTO damage_reports (
          request_id, request_no, user_id, user_name, user_student_id,
          equipment_id, equipment_code, equipment_name, issue_type, quantity, description, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN')
      `);

      // ประมวลผลสต็อกและสภาพของอุปกรณ์แต่ละชิ้น
      for (let i = 0; i < itemList.length; i++) {
        const it = itemList[i];
        const key = it.code ? String(it.code).trim() : it.equipment_id ? `ID_${it.equipment_id}` : `IDX_${i}`;
        const detail = returned_items && returned_items[key] ? returned_items[key] : null;

        const borrowedQty = Number(it.quantity) || 1;
        const goodQty = detail ? Math.max(0, Number(detail.goodQty) || 0) : borrowedQty;
        const consumedQty = detail ? Math.max(0, Number(detail.consumedQty) || 0) : 0;
        const damagedQty = detail ? Math.max(0, Number(detail.damagedQty) || 0) : 0;
        const lostQty = detail ? Math.max(0, Number(detail.lostQty) || 0) : 0;
        const damageNote = detail?.damageNote?.trim() || '';

        const eq = it.equipment_id
          ? (db.prepare('SELECT * FROM equipment WHERE id = ?').get(it.equipment_id) as any)
          : it.code
          ? (db.prepare('SELECT * FROM equipment WHERE code = ?').get(it.code) as any)
          : null;

        if (eq) {
          // ปรับจำนวนรวมกรณีใช้สิ้นเปลืองหรือชำรุด/สูญหายบางส่วน
          const reducedTotal = Math.max(0, eq.quantity - consumedQty);
          const restoredAvailable = Math.min(reducedTotal, eq.available + goodQty);

          let nextEqStatus = eq.status;
          if (eq.item_type === 'ครุภัณฑ์' || reducedTotal <= 1) {
            if (damagedQty > 0) nextEqStatus = 'DAMAGED';
            else if (lostQty > 0) nextEqStatus = 'LOST';
            else if (restoredAvailable > 0) nextEqStatus = 'AVAILABLE';
          } else {
            if (restoredAvailable > 0) nextEqStatus = 'AVAILABLE';
            else if (damagedQty > 0) nextEqStatus = 'DAMAGED';
            else if (lostQty > 0) nextEqStatus = 'LOST';
          }

          db.prepare(`
            UPDATE equipment
            SET quantity = ?, available = ?, status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(reducedTotal, restoredAvailable, nextEqStatus, eq.id);
        }

        // บันทึกรายงานอุปกรณ์ชำรุด/สูญหายอัตโนมัติ (ถ้ามี)
        if (damagedQty > 0) {
          insertDamage.run(
            reqRecord.id,
            reqRecord.request_no,
            reqRecord.user_id,
            reqRecord.user_name,
            reqRecord.user_student_id,
            eq?.id || it.equipment_id || null,
            eq?.code || it.code || '',
            it.name,
            'DAMAGED',
            damagedQty,
            damageNote || 'ตรวจพบชำรุดขณะรับคืนอุปกรณ์'
          );
        }
        if (lostQty > 0) {
          insertDamage.run(
            reqRecord.id,
            reqRecord.request_no,
            reqRecord.user_id,
            reqRecord.user_name,
            reqRecord.user_student_id,
            eq?.id || it.equipment_id || null,
            eq?.code || it.code || '',
            it.name,
            'LOST',
            lostQty,
            damageNote || 'แจ้งสูญหายขณะส่งคืนอุปกรณ์'
          );
        }
      }

      const summaryNote =
        admin_note?.trim() ||
        return_note?.trim() ||
        'เจ้าหน้าที่ตรวจสอบสภาพและอนุมัติรับคืนอุปกรณ์ครบถ้วนแล้ว';

      db.prepare(`
        UPDATE borrow_requests 
        SET status = 'RETURNED',
            return_req_status = 'COMPLETED',
            returned_items_json = ?,
            return_note = ?,
            admin_note = ?,
            returned_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(
        returned_items ? JSON.stringify(returned_items) : null,
        summaryNote,
        summaryNote,
        request_id
      );

      const updated = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(request_id);
      return NextResponse.json({
        message: 'อนุมัติรับคืนอุปกรณ์และอัปเดตคลังสต็อกเรียบร้อยแล้ว',
        request: updated,
      });
    }

    return NextResponse.json({ error: 'ไม่พบคำสั่งที่ระบุ' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE /api/borrow?id=... (ลบรายการคำขอยืมที่มีสถานะ ไม่อนุมัติ / REJECTED)
export async function DELETE(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'กรุณาระบุรหัสรายการที่ต้องการลบ' }, { status: 400 });
    }

    const db = getDB();
    const reqRecord = db.prepare('SELECT * FROM borrow_requests WHERE id = ?').get(id) as any;
    if (!reqRecord) {
      return NextResponse.json({ error: 'ไม่พบรายการคำขอยืมนี้' }, { status: 404 });
    }

    const isAdmin = auth.role === 'ADMIN' || auth.role === 'SUPER_ADMIN';
    const isOwner = Number(reqRecord.user_id) === Number(auth.userId);
    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ลบรายการคำขอยืมนี้' }, { status: 403 });
    }

    if (reqRecord.status !== 'REJECTED') {
      return NextResponse.json({ error: 'สามารถลบได้เฉพาะรายการที่มีสถานะไม่อนุมัติเท่านั้น' }, { status: 400 });
    }

    db.prepare('DELETE FROM borrow_request_items WHERE request_id = ?').run(id);
    db.prepare('DELETE FROM borrow_requests WHERE id = ?').run(id);

    return NextResponse.json({ message: 'ลบรายการคำขอที่ไม่อนุมัติเรียบร้อยแล้ว' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
