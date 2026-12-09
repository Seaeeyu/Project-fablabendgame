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

// GET /api/damage-reports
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
      SELECT d.*,
             u.phone as user_phone,
             e.image_url as equipment_image_url,
             e.status as equipment_status,
             e.available as equipment_available,
             e.quantity as equipment_total_quantity,
             e.unit as equipment_unit,
             e.location as equipment_location
      FROM damage_reports d
      LEFT JOIN users u ON d.user_id = u.id
      LEFT JOIN equipment e ON d.equipment_id = e.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (auth.role !== 'ADMIN' && auth.role !== 'SUPER_ADMIN') {
      query += ' AND d.user_id = ?';
      params.push(auth.userId);
    }

    if (status && status !== 'ALL') {
      if (status === 'IN_PROGRESS') {
        query += " AND d.status IN ('INVESTIGATING', 'REPAIRING')";
      } else {
        query += ' AND d.status = ?';
        params.push(status);
      }
    }

    if (search) {
      query +=
        ' AND (d.equipment_name LIKE ? OR d.equipment_code LIKE ? OR d.request_no LIKE ? OR d.user_name LIKE ? OR d.user_student_id LIKE ? OR d.description LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s, s, s, s);
    }

    query += ' ORDER BY d.id DESC';
    const reports = db.prepare(query).all(...params);

    return NextResponse.json(
      { reports },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/damage-reports (ผู้ใช้งานแจ้งอุปกรณ์ชำรุด/สูญหาย/ทำงานผิดปกติ)
export async function POST(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }, { status: 401 });
    }

    const body = await request.json();
    const {
      request_id,
      request_no,
      equipment_id,
      equipment_code,
      equipment_name,
      issue_type = 'DAMAGED',
      quantity = 1,
      severity = 'MEDIUM',
      description,
      image_url,
      request_action = 'RETURN_ONLY',
      appointment_date,
      schedule_note,
    } = body;

    if (!description?.trim()) {
      return NextResponse.json({ error: 'กรุณาระบุรายละเอียดอาการชำรุดหรือปัญหาที่พบ' }, { status: 400 });
    }

    const db = getDB();
    let eqRow: any = null;
    if (equipment_id) {
      eqRow = db.prepare('SELECT * FROM equipment WHERE id = ?').get(equipment_id);
    } else if (equipment_code) {
      eqRow = db.prepare('SELECT * FROM equipment WHERE code = ?').get(String(equipment_code).trim());
    }

    const resolvedName = eqRow?.name || equipment_name?.trim();
    if (!resolvedName) {
      return NextResponse.json({ error: 'กรุณาเลือกอุปกรณ์ที่ต้องการแจ้งปัญหา' }, { status: 400 });
    }

    const validIssueType = ['DAMAGED', 'LOST', 'MALFUNCTION'].includes(issue_type)
      ? issue_type
      : 'DAMAGED';
    const validSeverity = ['LOW', 'MEDIUM', 'HIGH'].includes(severity) ? severity : 'MEDIUM';
    const validQty = Math.max(1, parseInt(String(quantity), 10) || 1);
    const validAction = request_action === 'REPLACE_NEW' ? 'REPLACE_NEW' : 'RETURN_ONLY';
    const cleanAppointment = appointment_date?.trim() || null;
    const scheduleStatus = cleanAppointment ? 'PENDING_ADMIN' : 'NONE';

    // ตรวจสอบสต็อกในคลังหากขอรับชิ้นใหม่ทดแทน
    if (validAction === 'REPLACE_NEW') {
      if (!eqRow) {
        return NextResponse.json(
          { error: 'ไม่พบข้อมูลอุปกรณ์ในคลังสำหรับตรวจสอบสต็อก กรุณาเลือก "คืนอุปกรณ์ชำรุดอย่างเดียว"' },
          { status: 400 }
        );
      }
      if (Number(eqRow.available || 0) < validQty) {
        return NextResponse.json(
          {
            error: `อุปกรณ์ในคลังมีไม่เพียงพอสำหรับเปลี่ยนทดแทน (คงเหลือ ${eqRow.available} ${eqRow.unit || 'ชิ้น'}, ต้องการ ${validQty}) กรุณาเลือก "คืนอุปกรณ์ชำรุดอย่างเดียว"`,
          },
          { status: 400 }
        );
      }
    }

    // ตรวจสอบ request_no จาก request_id หากไม่ได้ส่งมาตรงๆ
    let resolvedRequestNo = request_no?.trim() || null;
    if (request_id && !resolvedRequestNo) {
      const reqRow = db.prepare('SELECT request_no FROM borrow_requests WHERE id = ?').get(request_id) as any;
      if (reqRow?.request_no) resolvedRequestNo = reqRow.request_no;
    }

    const stmt = db.prepare(`
      INSERT INTO damage_reports (
        request_id, request_no, user_id, user_name, user_student_id,
        equipment_id, equipment_code, equipment_name,
        issue_type, quantity, severity, description, image_url, status,
        request_action, appointment_date, schedule_status, schedule_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?, ?, ?)
    `);

    const result = stmt.run(
      request_id || null,
      resolvedRequestNo,
      auth.userId,
      auth.name,
      auth.studentId,
      eqRow?.id || equipment_id || null,
      eqRow?.code || equipment_code || '',
      resolvedName,
      validIssueType,
      validQty,
      validSeverity,
      description.trim(),
      image_url || null,
      validAction,
      cleanAppointment,
      scheduleStatus,
      schedule_note?.trim() || null
    );

    const created = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(result.lastInsertRowid);

    return NextResponse.json({
      message: 'ส่งรายงานแจ้งอุปกรณ์ชำรุดเรียบร้อยแล้ว เจ้าหน้าที่จะดำเนินการตรวจสอบโดยเร็ว',
      report: created,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PUT /api/damage-reports (Admin อัปเดตสถานะ 4 ขั้นตอน / ซิงค์สถานะคลังอุปกรณ์ / หรือเจ้าของแก้ไขตอนยังไม่ตรวจ)
export async function PUT(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }, { status: 401 });
    }

    const body = await request.json();
    const {
      id,
      status,
      admin_note,
      resolution_type,
      syncEquipmentAction, // 'AUTO' | 'NONE' | 'MARK_DAMAGED' | 'MARK_LOST' | 'MARK_SUSPENDED' | 'RESTORE_AVAILABLE' | 'DELIVER_REPLACEMENT'
      damaged_confirmed_qty,
      normal_confirmed_qty,
      received_qty,
      confirmPartialReceive,
      description,
      severity,
      issue_type,
      quantity,
      action, // สำหรับ User ตอบกลับเวลานัด: 'CONFIRM_APPOINTMENT' | 'PROPOSE_APPOINTMENT'
      scheduleAction, // สำหรับ Admin จัดการเวลานัด: 'CONFIRM_APPOINTMENT' | 'PROPOSE_APPOINTMENT'
      proposed_appointment_date,
      schedule_note,
      request_action,
      appointment_date,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'กรุณาระบุรหัสรายงาน' }, { status: 400 });
    }

    const db = getDB();
    const existing = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id) as any;
    if (!existing) {
      return NextResponse.json({ error: 'ไม่พบรายงานแจ้งอุปกรณ์ชำรุดนี้' }, { status: 404 });
    }

    const isAdmin = auth.role === 'ADMIN' || auth.role === 'SUPER_ADMIN';
    const isOwner = Number(existing.user_id) === Number(auth.userId);

    // กรณีผู้ใช้งาน (เจ้าของรายการ) ยืนยันหรือขอเปลี่ยนเวลานัดหมายส่งคืน/รับชิ้นใหม่
    if (action === 'CONFIRM_APPOINTMENT') {
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์แก้ไขรายงานนี้' }, { status: 403 });
      }
      const finalDate = existing.proposed_appointment_date || existing.appointment_date;
      db.prepare(`
        UPDATE damage_reports
        SET appointment_date = ?,
            proposed_appointment_date = NULL,
            schedule_status = 'CONFIRMED',
            schedule_note = COALESCE(?, schedule_note),
            status = CASE WHEN status = 'OPEN' THEN 'INVESTIGATING' ELSE status END,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(finalDate, schedule_note?.trim() || null, id);

      const updated = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id);
      return NextResponse.json({
        message: 'ยืนยันวัน-เวลานัดหมายเรียบร้อยแล้ว (เข้าสู่ขั้นตอนกำลังตรวจสอบ)',
        report: updated,
      });
    }

    if (action === 'PROPOSE_APPOINTMENT') {
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์แก้ไขรายงานนี้' }, { status: 403 });
      }
      if (!proposed_appointment_date?.trim()) {
        return NextResponse.json({ error: 'กรุณาระบุวัน-เวลานัดหมายที่ต้องการเสนอใหม่' }, { status: 400 });
      }
      db.prepare(`
        UPDATE damage_reports
        SET proposed_appointment_date = ?,
            schedule_status = 'USER_PROPOSED',
            schedule_note = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(proposed_appointment_date.trim(), schedule_note?.trim() || null, id);

      const updated = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id);
      return NextResponse.json({
        message: 'ส่งคำขอเปลี่ยนเวลานัดหมายไปยังเจ้าหน้าที่แล้ว',
        report: updated,
      });
    }

    if (!isAdmin) {
      if (!isOwner) {
        return NextResponse.json({ error: 'ไม่มีสิทธิ์แก้ไขรายงานนี้' }, { status: 403 });
      }

      if (existing.status !== 'OPEN') {
        return NextResponse.json(
          { error: 'ไม่สามารถแก้ไขได้ เนื่องจากเจ้าหน้าที่รับเรื่องตรวจสอบแล้ว' },
          { status: 400 }
        );
      }

      db.prepare(`
        UPDATE damage_reports
        SET description = COALESCE(?, description),
            severity = COALESCE(?, severity),
            issue_type = COALESCE(?, issue_type),
            quantity = COALESCE(?, quantity),
            request_action = COALESCE(?, request_action),
            appointment_date = COALESCE(?, appointment_date),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        description?.trim() || null,
        severity || null,
        issue_type || null,
        quantity ? Math.max(1, parseInt(String(quantity), 10)) : null,
        request_action || null,
        appointment_date?.trim() || null,
        id
      );

      const updated = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id);
      return NextResponse.json({ message: 'แก้ไขข้อมูลการแจ้งเรียบร้อยแล้ว', report: updated });
    }

    // กรณี Admin / Super Admin จัดการเวลานัดหมาย
    if (scheduleAction === 'CONFIRM_APPOINTMENT') {
      if (existing.schedule_status === 'ADMIN_PROPOSED') {
        return NextResponse.json(
          { error: 'รอผู้ใช้งานยืนยันเวลานัดใหม่ที่เสนอไปก่อน จึงจะสามารถดำเนินการต่อได้' },
          { status: 400 }
        );
      }
      const confirmedDate =
        proposed_appointment_date?.trim() || existing.proposed_appointment_date || existing.appointment_date || null;
      db.prepare(`
        UPDATE damage_reports
        SET appointment_date = COALESCE(?, appointment_date),
            proposed_appointment_date = NULL,
            schedule_status = 'CONFIRMED',
            schedule_note = COALESCE(?, schedule_note),
            status = CASE WHEN status = 'OPEN' THEN 'INVESTIGATING' ELSE status END,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(confirmedDate, schedule_note?.trim() || null, id);

      const updated = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id);
      return NextResponse.json({
        message: 'ยืนยันเวลานัดหมายและเข้าสู่ขั้นตอนกำลังตรวจสอบเรียบร้อยแล้ว',
        report: updated,
      });
    }

    if (scheduleAction === 'PROPOSE_APPOINTMENT') {
      if (!proposed_appointment_date?.trim()) {
        return NextResponse.json({ error: 'กรุณาระบุวัน-เวลานัดหมายใหม่ที่ต้องการเสนอ' }, { status: 400 });
      }
      db.prepare(`
        UPDATE damage_reports
        SET proposed_appointment_date = ?,
            schedule_status = 'ADMIN_PROPOSED',
            schedule_note = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(proposed_appointment_date.trim(), schedule_note?.trim() || null, id);

      const updated = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id);
      return NextResponse.json({ message: 'ส่งข้อเสนอเปลี่ยนเวลานัดหมายไปยังผู้ใช้งานแล้ว', report: updated });
    }

    // กรณี Admin ยืนยันรับอุปกรณ์เข้าตรวจสอบแบบไม่ครบจำนวน -> ปรับยอดแจ้งชำรุดเท่าที่รับจริง และตีกลับส่วนที่ขาดเข้ารายการยืม
    if (confirmPartialReceive) {
      const origQty = Math.max(1, Number(existing.quantity) || 1);
      const confirmedReceived = Math.max(
        0,
        Math.min(origQty, parseInt(String(received_qty ?? 0), 10) || 0)
      );
      const missingQty = origQty - confirmedReceived;

      if (confirmedReceived === 0) {
        const noteText = existing.admin_note
          ? `${existing.admin_note} | ไม่ได้นำอุปกรณ์มาตรวจสอบ ตีกลับทั้งหมด ${origQty} ชิ้นเข้ารายการยืม`
          : `ไม่ได้นำอุปกรณ์มาตรวจสอบ ตีกลับทั้งหมด ${origQty} ชิ้นเข้ารายการยืม`;
        db.prepare(`
          UPDATE damage_reports
          SET status = 'RESOLVED',
              received_qty = 0,
              damaged_confirmed_qty = 0,
              normal_confirmed_qty = 0,
              resolution_type = 'FIXED_RESTORED',
              admin_note = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(noteText, id);

        const updated = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id);
        return NextResponse.json({
          message: `ยืนยันแล้ว: ตีกลับอุปกรณ์ทั้งหมด ${origQty} ชิ้นเข้ารายการยืมเรียบร้อยแล้ว`,
          report: updated,
        });
      }

      if (missingQty > 0) {
        const partialNote = `รับเข้าตรวจสอบจริง ${confirmedReceived} ชิ้น (ตีกลับส่วนที่ไม่ได้นำมาตรวจ ${missingQty} ชิ้นเข้ารายการยืม)`;
        const noteText = existing.admin_note
          ? `${existing.admin_note} | ${partialNote}`
          : partialNote;
        db.prepare(`
          UPDATE damage_reports
          SET quantity = ?,
              received_qty = ?,
              status = 'INVESTIGATING',
              admin_note = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(confirmedReceived, confirmedReceived, noteText, id);

        const updated = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id);
        return NextResponse.json({
          message: `รับเข้าตรวจสอบ ${confirmedReceived} ชิ้น และตีกลับ ${missingQty} ชิ้นเข้ารายการยืมแล้ว`,
          report: updated,
        });
      }
    }

    const reportQty = Math.max(1, Number(existing.quantity) || 1);
    const hasSplitQty = damaged_confirmed_qty !== undefined && damaged_confirmed_qty !== null;
    const damagedQty = hasSplitQty
      ? Math.max(0, Math.min(reportQty, parseInt(String(damaged_confirmed_qty), 10) || 0))
      : resolution_type === 'FIXED_RESTORED'
      ? 0
      : reportQty;
    const normalQty = Math.max(0, reportQty - damagedQty);

    const validStatuses = ['OPEN', 'INVESTIGATING', 'REPAIRING', 'RESOLVED'];
    const nextStatus = validStatuses.includes(status) ? status : existing.status;

    const computedResolution =
      nextStatus === 'RESOLVED'
        ? damagedQty > 0 && normalQty > 0
          ? 'PARTIAL_DAMAGED'
          : damagedQty > 0
          ? 'DAMAGED_CONFIRMED'
          : 'FIXED_RESTORED'
        : resolution_type !== undefined
        ? resolution_type || null
        : existing.resolution_type;

    let isReplacementDelivered = existing.replacement_delivered || 0;

    // กรณี Admin ตรวจสอบแล้วสรุปผลแบบอัตโนมัติ (รองรับทั้งชิ้นเดียวและแยกจำนวนเสียจริง/ปกติ)
    if (nextStatus === 'RESOLVED' && syncEquipmentAction === 'AUTO' && existing.equipment_id) {
      const eq = db.prepare('SELECT * FROM equipment WHERE id = ?').get(existing.equipment_id) as any;
      if (eq) {
        if (existing.request_action === 'REPLACE_NEW') {
          // ขอรับชิ้นใหม่ทดแทน: ส่งมอบและตัดสต็อกเฉพาะจำนวนที่ชำรุดจริง (damagedQty)
          if (damagedQty > 0 && !existing.replacement_delivered) {
            if (Number(eq.available || 0) < damagedQty) {
              return NextResponse.json(
                {
                  error: `อุปกรณ์ในคลังไม่เพียงพอสำหรับส่งมอบชิ้นใหม่ (คงเหลือ ${eq.available} ${eq.unit || 'ชิ้น'}, ต้องการ ${damagedQty})`,
                },
                { status: 400 }
              );
            }
            const nextAvail = Math.max(0, Number(eq.available || 0) - damagedQty);
            const nextEqStatus = eq.item_type === 'ครุภัณฑ์' || nextAvail === 0 ? 'BORROWED' : eq.status;
            db.prepare(
              'UPDATE equipment SET available = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
            ).run(nextAvail, nextEqStatus, eq.id);
            isReplacementDelivered = 1;
          }
        } else {
          // คืนอุปกรณ์อย่างเดียว (RETURN_ONLY): ส่วนที่ใช้งานได้ปกติบวกกลับเข้าคลัง ส่วนที่ชำรุดจริงไม่บวกกลับ
          const nextAvail = Math.min(Number(eq.quantity || 0), Number(eq.available || 0) + normalQty);
          let nextEqStatus = eq.status;
          if (normalQty > 0 && nextAvail > 0 && eq.status !== 'SUSPENDED') {
            nextEqStatus = 'AVAILABLE';
          } else if (damagedQty > 0 && (eq.item_type === 'ครุภัณฑ์' || nextAvail === 0)) {
            nextEqStatus = existing.issue_type === 'LOST' ? 'LOST' : 'DAMAGED';
          }
          db.prepare(
            'UPDATE equipment SET available = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
          ).run(nextAvail, nextEqStatus, eq.id);
        }
      }
    } else if (syncEquipmentAction === 'DELIVER_REPLACEMENT') {
      if (!existing.equipment_id) {
        return NextResponse.json({ error: 'ไม่พบรหัสอุปกรณ์ในคลังสำหรับส่งมอบชิ้นใหม่' }, { status: 400 });
      }
      const eq = db.prepare('SELECT * FROM equipment WHERE id = ?').get(existing.equipment_id) as any;
      if (!eq) {
        return NextResponse.json({ error: 'ไม่พบอุปกรณ์ในระบบคลัง' }, { status: 404 });
      }
      const needQty = Math.max(1, damagedQty || reportQty);
      if (!existing.replacement_delivered && Number(eq.available || 0) < needQty) {
        return NextResponse.json(
          {
            error: `อุปกรณ์ในคลังไม่เพียงพอสำหรับส่งมอบชิ้นใหม่ (คงเหลือ ${eq.available} ${eq.unit || 'ชิ้น'}, ต้องการ ${needQty})`,
          },
          { status: 400 }
        );
      }

      if (!existing.replacement_delivered) {
        const nextAvail = Math.max(0, Number(eq.available || 0) - needQty);
        const nextEqStatus = eq.item_type === 'ครุภัณฑ์' || nextAvail === 0 ? 'BORROWED' : eq.status;
        db.prepare('UPDATE equipment SET available = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
          nextAvail,
          nextEqStatus,
          eq.id
        );
        isReplacementDelivered = 1;
      }
    }

    const finalResolution = computedResolution;
    const effectiveSyncAction = syncEquipmentAction === 'AUTO' ? 'NONE' : syncEquipmentAction;

    // กรณี Admin ปิดเคสแบบ "คืนอุปกรณ์ชำรุดอย่างเดียว (ไม่รับชิ้นใหม่)" -> ตัดรายการ/จำนวนออกจากใบยืม-คืนอัตโนมัติ
    let borrowDeductedFlag = existing.borrow_deducted || 0;
    if (
      nextStatus === 'RESOLVED' &&
      (existing.request_action || 'RETURN_ONLY') === 'RETURN_ONLY' &&
      existing.request_id &&
      !existing.borrow_deducted
    ) {
      const borrowReq = db
        .prepare('SELECT * FROM borrow_requests WHERE id = ?')
        .get(existing.request_id) as any;
      if (borrowReq && borrowReq.status === 'BORROWED') {
        const deductQty = Math.max(1, Number(existing.quantity) || 1);
        let items: any[] = [];
        if (borrowReq.items_json) {
          try {
            const p = JSON.parse(borrowReq.items_json);
            if (Array.isArray(p)) items = p;
          } catch {}
        }
        if (items.length === 0 && borrowReq.equipment_id) {
          items = [
            {
              equipment_id: borrowReq.equipment_id,
              code: borrowReq.equipment_code,
              name: borrowReq.equipment_name,
              quantity: borrowReq.quantity || 1,
              unit: 'ชิ้น',
            },
          ];
        }

        let remainingToDeduct = deductQty;
        const nextItems: any[] = [];
        for (const it of items) {
          const isMatch = existing.equipment_id
            ? Number(it.equipment_id) === Number(existing.equipment_id)
            : it.name === existing.equipment_name;
          if (isMatch && remainingToDeduct > 0) {
            const itemQty = Number(it.quantity) || 1;
            const taken = Math.min(itemQty, remainingToDeduct);
            remainingToDeduct -= taken;
            const left = itemQty - taken;
            if (left > 0) {
              nextItems.push({ ...it, quantity: left });
            }
          } else {
            nextItems.push(it);
          }
        }

        const nextTotalQty = nextItems.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0);
        if (nextItems.length === 0 || nextTotalQty <= 0) {
          db.prepare(`
            UPDATE borrow_requests
            SET items_json = '[]',
                quantity = 0,
                status = 'RETURNED',
                return_req_status = 'COMPLETED',
                returned_at = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(borrowReq.id);
        } else {
          const firstItem = nextItems[0];
          db.prepare(`
            UPDATE borrow_requests
            SET items_json = ?,
                quantity = ?,
                equipment_id = ?,
                equipment_code = ?,
                equipment_name = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(
            JSON.stringify(nextItems),
            nextTotalQty,
            firstItem.equipment_id ?? borrowReq.equipment_id,
            firstItem.code ?? borrowReq.equipment_code,
            firstItem.name ?? borrowReq.equipment_name,
            borrowReq.id
          );
        }
        borrowDeductedFlag = 1;
      }
    }

    const nextReceivedQty =
      received_qty !== undefined && received_qty !== null
        ? Math.max(0, Math.min(reportQty, parseInt(String(received_qty), 10) || 0))
        : existing.received_qty ?? 0;

    db.prepare(`
      UPDATE damage_reports
      SET status = ?,
          admin_note = ?,
          resolution_type = ?,
          replacement_delivered = ?,
          borrow_deducted = ?,
          damaged_confirmed_qty = ?,
          normal_confirmed_qty = ?,
          received_qty = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      nextStatus,
      admin_note !== undefined ? admin_note?.trim() || null : existing.admin_note,
      finalResolution,
      isReplacementDelivered,
      borrowDeductedFlag,
      nextStatus === 'RESOLVED' ? damagedQty : existing.damaged_confirmed_qty || 0,
      nextStatus === 'RESOLVED' ? normalQty : existing.normal_confirmed_qty || 0,
      nextReceivedQty,
      id
    );

    // ซิงค์สถานะ/สต็อกของอุปกรณ์ในคลังตามที่ Admin เลือก
    if (existing.equipment_id && effectiveSyncAction && effectiveSyncAction !== 'NONE') {
      const eq = db.prepare('SELECT * FROM equipment WHERE id = ?').get(existing.equipment_id) as any;
      if (eq) {
        // กรณี Admin ยืนยันรับอุปกรณ์เข้าตรวจสอบแบบไม่ครบจำนวน -> ปรับยอดแจ้งชำรุดเท่าที่รับจริง และตีกลับส่วนที่ขาดเข้ารายการยืม
    if (confirmPartialReceive) {
      const origQty = Math.max(1, Number(existing.quantity) || 1);
      const confirmedReceived = Math.max(
        0,
        Math.min(origQty, parseInt(String(received_qty ?? 0), 10) || 0)
      );
      const missingQty = origQty - confirmedReceived;

      if (confirmedReceived === 0) {
        const noteText = existing.admin_note
          ? `${existing.admin_note} | ไม่ได้นำอุปกรณ์มาตรวจสอบ ตีกลับทั้งหมด ${origQty} ชิ้นเข้ารายการยืม`
          : `ไม่ได้นำอุปกรณ์มาตรวจสอบ ตีกลับทั้งหมด ${origQty} ชิ้นเข้ารายการยืม`;
        db.prepare(`
          UPDATE damage_reports
          SET status = 'RESOLVED',
              received_qty = 0,
              damaged_confirmed_qty = 0,
              normal_confirmed_qty = 0,
              resolution_type = 'FIXED_RESTORED',
              admin_note = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(noteText, id);

        const updated = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id);
        return NextResponse.json({
          message: `ยืนยันแล้ว: ตีกลับอุปกรณ์ทั้งหมด ${origQty} ชิ้นเข้ารายการยืมเรียบร้อยแล้ว`,
          report: updated,
        });
      }

      if (missingQty > 0) {
        const partialNote = `รับเข้าตรวจสอบจริง ${confirmedReceived} ชิ้น (ตีกลับส่วนที่ไม่ได้นำมาตรวจ ${missingQty} ชิ้นเข้ารายการยืม)`;
        const noteText = existing.admin_note
          ? `${existing.admin_note} | ${partialNote}`
          : partialNote;
        db.prepare(`
          UPDATE damage_reports
          SET quantity = ?,
              received_qty = ?,
              status = 'INVESTIGATING',
              admin_note = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(confirmedReceived, confirmedReceived, noteText, id);

        const updated = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id);
        return NextResponse.json({
          message: `รับเข้าตรวจสอบ ${confirmedReceived} ชิ้น และตีกลับ ${missingQty} ชิ้นเข้ารายการยืมแล้ว`,
          report: updated,
        });
      }
    }

    const reportQty = Math.max(1, Number(existing.quantity) || 1);

        if (effectiveSyncAction === 'MARK_DAMAGED') {
          const nextAvail = Math.max(0, eq.available - reportQty);
          const nextStatusEq = eq.item_type === 'ครุภัณฑ์' || nextAvail === 0 ? 'DAMAGED' : eq.status;
          db.prepare('UPDATE equipment SET available = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run(nextAvail, nextStatusEq, eq.id);
        } else if (effectiveSyncAction === 'MARK_LOST') {
          const nextAvail = Math.max(0, eq.available - reportQty);
          const nextStatusEq = eq.item_type === 'ครุภัณฑ์' || nextAvail === 0 ? 'LOST' : eq.status;
          db.prepare('UPDATE equipment SET available = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run(nextAvail, nextStatusEq, eq.id);
        } else if (effectiveSyncAction === 'MARK_SUSPENDED') {
          db.prepare("UPDATE equipment SET status = 'SUSPENDED', updated_at = CURRENT_TIMESTAMP WHERE id = ?")
            .run(eq.id);
        } else if (effectiveSyncAction === 'RESTORE_AVAILABLE') {
          const restoredAvail = Math.min(eq.quantity, eq.available + reportQty);
          db.prepare(
            "UPDATE equipment SET available = ?, status = 'AVAILABLE', updated_at = CURRENT_TIMESTAMP WHERE id = ?"
          ).run(restoredAvail, eq.id);
        }
      }
    }

    const updated = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id);
    return NextResponse.json({
      message:
        nextStatus === 'RESOLVED'
          ? 'ปิดเคสรายงานอุปกรณ์ชำรุดเรียบร้อยแล้ว'
          : 'อัปเดตสถานะการตรวจสอบเรียบร้อยแล้ว',
      report: updated,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE /api/damage-reports?id=...
export async function DELETE(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'กรุณาระบุรหัสรายงาน' }, { status: 400 });
    }

    const db = getDB();
    const existing = db.prepare('SELECT * FROM damage_reports WHERE id = ?').get(id) as any;
    if (!existing) {
      return NextResponse.json({ error: 'ไม่พบรายงานนี้' }, { status: 404 });
    }

    const isAdmin = auth.role === 'ADMIN' || auth.role === 'SUPER_ADMIN';
    const isOwner = Number(existing.user_id) === Number(auth.userId);

    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ลบรายงานนี้' }, { status: 403 });
    }
    if (!isAdmin && existing.status !== 'OPEN') {
      return NextResponse.json({ error: 'ไม่สามารถยกเลิกได้ เนื่องจากเจ้าหน้าที่รับเรื่องตรวจสอบแล้ว' }, { status: 400 });
    }

    db.prepare('DELETE FROM damage_reports WHERE id = ?').run(id);
    return NextResponse.json({ message: 'ลบรายงานแจ้งชำรุดเรียบร้อยแล้ว' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
