'use client';

import React, { useState, useEffect } from 'react';
import {
  RotateCcw, Package, Calendar, Clock, CheckCircle2, AlertTriangle,
  AlertCircle, Eye, Send, X, RefreshCw, Box, Boxes, Info, Check
} from 'lucide-react';
import { BorrowRequestRecord, BorrowRequestItemDetail } from './EquipmentReservationView';

interface UserReturnViewProps {
  currentUser?: any;
}

export default function UserReturnView({ currentUser }: UserReturnViewProps) {
  const [requests, setRequests] = useState<BorrowRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modal แจ้งส่งคืนอุปกรณ์
  const [returnModalReq, setReturnModalReq] = useState<BorrowRequestRecord | null>(null);
  const [apptDate, setApptDate] = useState('');
  const [apptTime, setApptTime] = useState('13:00');
  const [returnNote, setReturnNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Modal ตอบรับเวลานัดคืนใหม่เมื่อ Admin ขอเลื่อนเวลานัดคืน
  const [rescheduleModalReq, setRescheduleModalReq] = useState<BorrowRequestRecord | null>(null);
  const [isCounterMode, setIsCounterMode] = useState(false);
  const [counterDate, setCounterDate] = useState('');
  const [counterTime, setCounterTime] = useState('13:00');
  const [counterNote, setCounterNote] = useState('');

  // Modal ดูรายละเอียด
  const [detailReq, setDetailReq] = useState<BorrowRequestRecord | null>(null);

  const isOwner = (req: BorrowRequestRecord) => {
    if (!currentUser) return true;
    return (
      Number(currentUser.id) === Number(req.user_id) ||
      (currentUser.student_id && currentUser.student_id === req.user_student_id)
    );
  };

  const fetchMyReturnList = async (showAnim = false) => {
    try {
      if (showAnim) setRefreshing(true);
      else setLoading(true);

      const res = await fetch(`/api/borrow?t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.requests) {
        // กรองเฉพาะของตนเอง (กรณี Admin/SuperAdmin เข้าเมนู User)
        const mine = (data.requests as BorrowRequestRecord[]).filter((r) => isOwner(r));
        setRequests(mine);
      }
    } catch (err) {
      console.error('Failed to load return items:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMyReturnList();
  }, [currentUser]);

  const parseItems = (jsonStr?: string): BorrowRequestItemDetail[] => {
    if (!jsonStr) return [];
    try {
      const p = JSON.parse(jsonStr);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  };

  const checkIsOverdue = (returnDateStr?: string) => {
    if (!returnDateStr) return false;
    const datePart = returnDateStr.trim().split(/\s+/)[0];
    const due = new Date(`${datePart}T23:59:59`);
    return !isNaN(due.getTime()) && new Date() > due;
  };

  const activeBorrowed = requests.filter((r) => r.status === 'BORROWED');
  const returnedHistory = requests.filter((r) => r.status === 'RETURNED');
  const overdueCount = activeBorrowed.filter((r) => checkIsOverdue(r.return_date)).length;
  const pendingRescheduleReturns = activeBorrowed.filter(
    (r) => r.return_req_status === 'RESCHEDULE_RETURN'
  );

  // เปิดหน้าต่างแจ้งส่งคืนอุปกรณ์
  const openRequestReturnModal = (req: BorrowRequestRecord) => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const defaultDate = `${yyyy}-${mm}-${dd}`;

    if (req.return_appointment_date) {
      const parts = req.return_appointment_date.trim().split(/\s+/);
      setApptDate(parts[0] || defaultDate);
      setApptTime(parts[1] || '13:00');
    } else {
      setApptDate(defaultDate);
      const nextHour = (today.getHours() + 1) % 24;
      setApptTime(`${String(nextHour).padStart(2, '0')}:00`);
    }

    setReturnNote(req.return_note || '');
    setReturnModalReq(req);
  };

  // กดยืนยันส่งแจ้งนัดคืนอุปกรณ์
  const handleSubmitReturnRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnModalReq || !apptDate) return;

    setSubmitting(true);
    try {
      const composedAppt = apptTime ? `${apptDate} ${apptTime}` : apptDate;
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REQUEST_RETURN',
          request_id: returnModalReq.id,
          return_appointment_date: composedAppt,
          return_note: returnNote.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถส่งแจ้งคืนอุปกรณ์ได้');

      setNotification({
        type: 'success',
        message: data.message || 'ส่งแจ้งนัดคืนอุปกรณ์เรียบร้อยแล้ว',
      });
      setReturnModalReq(null);
      fetchMyReturnList(true);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  // เปิดหน้าต่างตอบรับเมื่อ Admin ขอเปลี่ยนเวลานัดคืน
  const openRescheduleModal = (req: BorrowRequestRecord) => {
    const src = (req.proposed_return_appt || req.return_appointment_date || '').trim();
    const parts = src.split(/\s+/);
    setCounterDate(parts[0] || '');
    setCounterTime(parts[1] || '13:00');
    setCounterNote('');
    setIsCounterMode(false);
    setRescheduleModalReq(req);
  };

  const handleRespondReturnSchedule = async (decision: 'ACCEPT' | 'COUNTER') => {
    if (!rescheduleModalReq) return;
    if (decision === 'COUNTER' && !counterDate) {
      alert('กรุณาระบุวันที่นัดคืนที่สะดวก');
      return;
    }

    setSubmitting(true);
    try {
      const composedCounter = counterTime ? `${counterDate} ${counterTime}` : counterDate;
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESPOND_RETURN_SCHEDULE',
          request_id: rescheduleModalReq.id,
          decision,
          counter_return_appt: composedCounter,
          user_note: counterNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถบันทึกเวลานัดคืนได้');

      setNotification({
        type: 'success',
        message: data.message || 'บันทึกเวลานัดคืนเรียบร้อยแล้ว',
      });
      setRescheduleModalReq(null);
      fetchMyReturnList(true);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  const renderReturnStateBadge = (req: BorrowRequestRecord) => {
    const overdue = checkIsOverdue(req.return_date);
    if (req.return_req_status === 'RESCHEDULE_RETURN') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-blue-700 border border-blue-300">
          <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
          รอคุณยืนยันเวลานัดคืนใหม่
        </span>
      );
    }
    if (req.return_req_status === 'PENDING_INSPECTION' || req.return_req_status === 'CONFIRMED_RETURN_TIME') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-orange-50 text-orange-700 border border-orange-300">
          <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
          แจ้งคืนแล้ว (รอเจ้าหน้าที่ตรวจรับ)
        </span>
      );
    }
    if (req.return_req_status === 'WAITING_DROP_OFF') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-teal-50 text-teal-700 border border-teal-300">
          <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
          ตกลงเวลานัดแล้ว (รอนำไปส่งคืน)
        </span>
      );
    }
    if (req.return_req_status === 'INSPECTING' || req.return_req_status === 'PARTIAL_CHECK') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-300">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          ส่งมอบคืนแล้ว (รอตรวจสอบสภาพ)
        </span>
      );
    }
    if (overdue) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-300">
          <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
          เกินกำหนดส่งคืน!
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-200">
        <span className="w-2 h-2 rounded-full bg-indigo-600" />
        กำลังยืมใช้งาน
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Header */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              การคืนอุปกรณ์ห้องปฏิบัติการ FabLab
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              ตรวจสอบรายการที่กำลังยืม แจ้งนัดส่งคืนล่วงหน้า และติดตามผลการตรวจรับคืนจากเจ้าหน้าที่
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchMyReturnList(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-600' : 'text-slate-500'}`} />
          <span>ซิงค์ข้อมูล</span>
        </button>
      </div>

      {/* Notification */}
      {notification && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-bold flex items-center gap-3 shadow-xs animate-in fade-in ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* แจ้งเตือนเมื่อ Admin ขอเลื่อนเวลานัดรับคืน */}
      {pendingRescheduleReturns.length > 0 && (
        <div className="p-4 rounded-2xl bg-blue-50 border-2 border-blue-300 text-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-black text-blue-950">
                เจ้าหน้าที่ขอเปลี่ยนวัน-เวลานัดส่งคืนอุปกรณ์ ({pendingRescheduleReturns.length} รายการ)
              </p>
              <p className="text-xs text-blue-700 font-medium">
                กรุณาตรวจสอบและกดยืนยันเวลานัดส่งคืนใหม่
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openRescheduleModal(pendingRescheduleReturns[0])}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm cursor-pointer shrink-0"
          >
            ตรวจสอบเวลานัดคืนใหม่
          </button>
        </div>
      )}

      {/* 2. Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-xs font-black text-indigo-700 uppercase">กำลังถือครอง</span>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {activeBorrowed.length} <span className="text-xs font-bold text-slate-500">รายการ</span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-xs font-black text-rose-700 uppercase">เกินกำหนดส่งคืน</span>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {overdueCount} <span className="text-xs font-bold text-slate-500">รายการ</span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-xs font-black text-emerald-700 uppercase">ส่งคืนสำเร็จแล้ว</span>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {returnedHistory.length} <span className="text-xs font-bold text-slate-500">รายการ</span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3. ตารางรายการอุปกรณ์ที่กำลังถือครอง (ค้างส่งคืน) */}
      <div className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-indigo-600" />
            <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
              รายการอุปกรณ์ที่กำลังอยู่ในความครอบครอง ({activeBorrowed.length})
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-black text-slate-700 bg-slate-50/40">
                <th className="px-6 py-4">ชื่อรายการ / รหัสคำขอ</th>
                <th className="px-6 py-4">อุปกรณ์ในความครอบครอง</th>
                <th className="px-6 py-4">กำหนดส่งคืน / เวลานัดคืน</th>
                <th className="px-6 py-4 text-center">สถานะการคืน</th>
                <th className="px-6 py-4 text-right">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-slate-400 text-xs font-medium">
                    <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    กำลังโหลดรายการอุปกรณ์...
                  </td>
                </tr>
              ) : activeBorrowed.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-slate-400 px-6">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-500 mx-auto mb-3 border border-emerald-100">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-black text-slate-700">ไม่มีอุปกรณ์ที่ค้างส่งคืนในขณะนี้</p>
                    <p className="text-xs text-slate-400 mt-1">
                      เมื่อเจ้าหน้าที่ส่งมอบอุปกรณ์ให้คุณแล้ว รายการจะปรากฏในหน้านี้เพื่อให้กดแจ้งส่งคืนได้
                    </p>
                  </td>
                </tr>
              ) : (
                activeBorrowed.map((req) => {
                  const items = parseItems(req.items_json);
                  const overdue = checkIsOverdue(req.return_date);

                  return (
                    <tr
                      key={req.id}
                      className={`transition-colors hover:bg-slate-50/80 ${
                        overdue ? 'bg-rose-50/30' : ''
                      }`}
                    >
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <span className="font-black text-slate-900 text-sm sm:text-base block">
                            {req.title || req.equipment_name}
                          </span>
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] font-bold text-slate-600">
                            {req.request_no}
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        {items.length > 0 ? (
                          <div className="space-y-1">
                            <div className="flex flex-wrap gap-1.5 max-w-sm">
                              {items.slice(0, 3).map((it, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700"
                                >
                                  <span className="truncate max-w-[120px]">{it.name}</span>
                                  <span className="text-indigo-600 font-black">x{it.quantity}</span>
                                </span>
                              ))}
                              {items.length > 3 && (
                                <span className="px-2 py-1 rounded-lg text-xs font-black bg-indigo-50 text-indigo-600">
                                  +{items.length - 3} รายการ
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-bold text-slate-400">
                              รวม {items.length} ชนิด ({req.quantity} ชิ้น)
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs font-bold">
                            {req.equipment_name} ({req.quantity} ชิ้น)
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <div className="space-y-1 text-xs font-bold">
                          <div className={`flex items-center gap-1.5 ${overdue ? 'text-rose-700 font-black' : 'text-slate-700'}`}>
                            <Calendar className="w-3.5 h-3.5 shrink-0" />
                            <span>ครบกำหนด: {req.return_date || '-'}</span>
                          </div>
                          {req.return_appointment_date && (
                            <p className="text-[11px] text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md inline-block">
                              นัดคืน: {req.return_appointment_date}
                            </p>
                          )}
                          {req.return_req_status === 'RESCHEDULE_RETURN' && req.proposed_return_appt && (
                            <p className="text-[11px] font-black text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md block">
                              เจ้าหน้าที่เสนอเวลาคืนใหม่: {req.proposed_return_appt}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4 text-center">
                        {renderReturnStateBadge(req)}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {req.return_req_status === 'RESCHEDULE_RETURN' ? (
                            <button
                              type="button"
                              onClick={() => openRescheduleModal(req)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm cursor-pointer"
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>ยืนยันเวลานัดคืนใหม่</span>
                            </button>
                          ) : req.return_req_status === 'INSPECTING' ||
                            req.return_req_status === 'PARTIAL_CHECK' ? null : req.return_req_status ===
                              'PENDING_INSPECTION' ||
                            req.return_req_status === 'CONFIRMED_RETURN_TIME' ||
                            req.return_req_status === 'WAITING_DROP_OFF' ? (
                            <button
                              type="button"
                              onClick={() => openRequestReturnModal(req)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-black shadow-2xs transition-all cursor-pointer"
                            >
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              <span>แจ้งเปลี่ยนเวลา</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openRequestReturnModal(req)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-sm shadow-indigo-500/20 transition-all cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>แจ้งส่งคืนอุปกรณ์</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDetailReq(req)}
                            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                            title="ดูรายละเอียด"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. คำแนะนำในการส่งคืน */}
      <div className="p-5 rounded-2xl bg-blue-50/70 border border-blue-200/70 flex items-start gap-3.5">
        <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="text-xs text-blue-900 leading-relaxed">
          <p className="font-bold text-sm mb-0.5">ขั้นตอนการส่งคืนอุปกรณ์:</p>
          <ul className="list-disc list-inside space-y-1 text-slate-700 mt-1">
            <li>กดปุ่ม <strong>แจ้งส่งคืนอุปกรณ์</strong> เพื่อนัดวันและเวลาที่จะนำอุปกรณ์มาคืนที่ห้องปฏิบัติการ (หรือนำมาส่งคืนที่เคาน์เตอร์โดยตรง)</li>
            <li>เจ้าหน้าที่จะทำการสแกน QR Code ตรวจนับจำนวนและตรวจสอบความสมบูรณ์ของอุปกรณ์รายชิ้น</li>
            <li>สำหรับวัสดุเบิกจ่ายที่ใช้ประกอบโครงงานไปแล้ว สามารถแจ้งเจ้าหน้าที่ขณะส่งคืนได้โดยตรง</li>
          </ul>
        </div>
      </div>

      {/* MODAL 1: แจ้งนัดส่งคืนอุปกรณ์ */}
      {returnModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-auto">
            <div className="h-2 bg-gradient-to-r from-indigo-600 to-blue-600" />
            <form onSubmit={handleSubmitReturnRequest} className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center shrink-0">
                    <RotateCcw className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      {returnModalReq.return_req_status && returnModalReq.return_req_status !== 'NONE'
                        ? 'แจ้งเปลี่ยนเวลานัดส่งคืนอุปกรณ์'
                        : 'แจ้งส่งคืนอุปกรณ์'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {returnModalReq.return_req_status && returnModalReq.return_req_status !== 'NONE'
                        ? 'ระบุวัน-เวลานัดส่งคืนใหม่เพื่อส่งให้เจ้าหน้าที่ยืนยันอีกครั้ง'
                        : 'ระบุวัน-เวลาที่จะนำอุปกรณ์มาส่งมอบคืนให้เจ้าหน้าที่ตรวจสอบ'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReturnModalReq(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-bold">ชื่อรายการ:</span>
                  <span className="font-extrabold text-slate-900">
                    {returnModalReq.title || returnModalReq.request_no}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-bold">จำนวนอุปกรณ์รวม:</span>
                  <span className="font-extrabold text-indigo-700">{returnModalReq.quantity} ชิ้น</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-bold">วันครบกำหนดเดิม:</span>
                  <span className="font-bold text-slate-800">{returnModalReq.return_date}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    วันที่นำมาคืน <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={apptDate}
                    onChange={(e) => setApptDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    เวลานัดส่งคืน <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={apptTime}
                    onChange={(e) => setApptTime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  หมายเหตุการคืนอุปกรณ์ (ไม่บังคับ):
                </label>
                <textarea
                  rows={2}
                  value={returnNote}
                  onChange={(e) => setReturnNote(e.target.value)}
                  placeholder="เช่น อุปกรณ์ครบสมบูรณ์ / มีวัสดุเบิกจ่ายใช้ทำโปรเจกต์ไปแล้ว 2 ชิ้น..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setReturnModalReq(null)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-md shadow-indigo-500/20 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'กำลังส่ง...' : 'ยืนยันแจ้งส่งคืน'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ตอบรับเวลานัดคืนใหม่จาก Admin */}
      {rescheduleModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-auto">
            <div className="h-2 bg-gradient-to-r from-blue-600 to-emerald-500" />
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black text-slate-900">ยืนยันเวลานัดส่งคืนอุปกรณ์ใหม่</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    รายการ: <span className="font-bold text-slate-800">{rescheduleModalReq.title || rescheduleModalReq.request_no}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRescheduleModalReq(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {rescheduleModalReq.return_note && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <span className="font-black block mb-0.5">ข้อความจากเจ้าหน้าที่:</span>
                  {rescheduleModalReq.return_note}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] font-bold text-slate-400 block">เวลานัดคืนเดิม</span>
                  <p className="font-bold text-slate-600 line-through mt-0.5">
                    {rescheduleModalReq.return_appointment_date || rescheduleModalReq.return_date}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-blue-50 border-2 border-blue-300">
                  <span className="text-[11px] font-black text-blue-700 block">เวลานัดคืนใหม่ที่เสนอ</span>
                  <p className="font-black text-blue-950 mt-0.5">
                    {rescheduleModalReq.proposed_return_appt}
                  </p>
                </div>
              </div>

              {isCounterMode && (
                <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 space-y-3">
                  <span className="text-xs font-black text-purple-900 block">
                    ระบุวัน-เวลานัดคืนที่คุณสะดวก:
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="date"
                      value={counterDate}
                      onChange={(e) => setCounterDate(e.target.value)}
                      className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold"
                    />
                    <input
                      type="time"
                      value={counterTime}
                      onChange={(e) => setCounterTime(e.target.value)}
                      className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold"
                    />
                  </div>
                  <input
                    type="text"
                    value={counterNote}
                    onChange={(e) => setCounterNote(e.target.value)}
                    placeholder="ข้อความถึงเจ้าหน้าที่..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRespondReturnSchedule('COUNTER')}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black cursor-pointer"
                    >
                      ส่งเวลานัดคืนใหม่ให้เจ้าหน้าที่
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-2">
                {!isCounterMode ? (
                  <button
                    type="button"
                    onClick={() => setIsCounterMode(true)}
                    className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black cursor-pointer"
                  >
                    ขอเสนอเวลาอื่นกลับ
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsCounterMode(false)}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    ← ย้อนกลับ
                  </button>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleRespondReturnSchedule('ACCEPT')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md shadow-emerald-500/20 cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>ยืนยันตกลงตามเวลานัดคืนใหม่</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: ดูรายละเอียดรายการ */}
      {detailReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="h-2 bg-gradient-to-r from-indigo-600 to-blue-600 shrink-0" />
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {detailReq.title || detailReq.equipment_name}
                </h3>
                <p className="text-xs font-mono text-slate-500">{detailReq.request_no}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailReq(null)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-400 font-bold block">วันที่รับอุปกรณ์</span>
                  <span className="font-extrabold text-slate-900">{detailReq.borrow_date}</span>
                </div>
                <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100">
                  <span className="text-slate-500 font-bold block">กำหนดส่งคืน</span>
                  <span className="font-extrabold text-indigo-900">{detailReq.return_date}</span>
                </div>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {parseItems(detailReq.items_json).map((it, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="font-extrabold text-slate-900">{it.name}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-600">
                        {it.item_type || 'เบิกจ่าย'}
                      </span>
                    </div>
                    <span className="font-black text-indigo-600">
                      {it.quantity} {it.unit || 'ชิ้น'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailReq(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
