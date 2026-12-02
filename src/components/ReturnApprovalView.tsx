'use client';

import React, { useState, useEffect } from 'react';
import {
  PackageCheck, RotateCcw, QrCode, Search, RefreshCw, Clock,
  Calendar, CheckCircle2, AlertTriangle, AlertCircle, User,
  Phone, Eye, X, Send, Check, ClipboardCheck, Package
} from 'lucide-react';
import { BorrowRequestRecord, BorrowRequestItemDetail } from './EquipmentReservationView';
import ReturnInspectionModal from './ReturnInspectionModal';

interface ReturnApprovalViewProps {
  currentUser?: any;
}

type ReturnTabFilter =
  | 'RETURN_REQUEST'
  | 'WAITING_DROP_OFF'
  | 'INSPECTING'
  | 'OVERDUE'
  | 'RETURNED';

export default function ReturnApprovalView({ currentUser }: ReturnApprovalViewProps) {
  const [allRequests, setAllRequests] = useState<BorrowRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<ReturnTabFilter>('RETURN_REQUEST');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modal ยืนยันรับเรื่องแจ้งขอคืน (ซ้ายล่าง = กำหนดเวลานัดคืนใหม่, ขวาล่าง = ยืนยันส่งไปตรวจสอบสภาพ)
  const [approveReturnTarget, setApproveReturnTarget] = useState<BorrowRequestRecord | null>(null);
  const [isRescheduleMode, setIsRescheduleMode] = useState(false);
  const [newReturnDate, setNewReturnDate] = useState('');
  const [newReturnTime, setNewReturnTime] = useState('13:00');
  const [adminReturnNote, setAdminReturnNote] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  // Modal ยืนยันว่าได้รับอุปกรณ์จากผู้ยืมตามเวลานัดแล้ว (เพื่อส่งไปตรวจสอบสภาพ)
  const [receiveDropOffTarget, setReceiveDropOffTarget] = useState<BorrowRequestRecord | null>(null);
  const [receiveDropOffNote, setReceiveDropOffNote] = useState('');

  // Modal ตรวจสอบสภาพอุปกรณ์ & สแกน QR Code 3 สี
  const [inspectTarget, setInspectTarget] = useState<BorrowRequestRecord | null>(null);

  // Modal ดูรายละเอียด
  const [detailTarget, setDetailTarget] = useState<BorrowRequestRecord | null>(null);

  const fetchRequests = async (showAnim = false) => {
    try {
      if (showAnim) setRefreshing(true);
      else setLoading(true);

      const searchParam = search.trim() ? `&search=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/borrow?t=${Date.now()}${searchParam}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (data.requests) {
        setAllRequests(data.requests);
      }
    } catch (err) {
      console.error('Failed to fetch return requests:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchRequests();
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  const checkIsOverdue = (req: BorrowRequestRecord) => {
    if (req.status !== 'BORROWED' || !req.return_date) return false;
    const datePart = req.return_date.trim().split(/\s+/)[0];
    const due = new Date(`${datePart}T23:59:59`);
    return !isNaN(due.getTime()) && new Date() > due;
  };

  const parseItems = (jsonStr?: string): BorrowRequestItemDetail[] => {
    if (!jsonStr) return [];
    try {
      const p = JSON.parse(jsonStr);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  };

  // แยกหมวดหมู่ตาม 5 แท็บหลัก:
  // 1. แจ้งขอคืน = แสดงเฉพาะรายการที่ผู้ใช้งานกด "แจ้งส่งคืนอุปกรณ์" เข้ามา รอนัดหมายเวลา
  const returnRequestList = allRequests.filter(
    (r) =>
      r.status === 'BORROWED' &&
      (r.return_req_status === 'PENDING_INSPECTION' ||
        r.return_req_status === 'RESCHEDULE_RETURN' ||
        r.return_req_status === 'CONFIRMED_RETURN_TIME')
  );

  // 2. รอส่งมอบอุปกรณ์ = นัดตกลงเวลานัดรับคืนกันได้แล้ว รอผู้ใช้นำอุปกรณ์มาส่งตามเวลา
  const waitingDropOffList = allRequests.filter(
    (r) => r.status === 'BORROWED' && r.return_req_status === 'WAITING_DROP_OFF'
  );

  // 3. ตรวจสอบสภาพอุปกรณ์ = ผู้ใช้นำของมาส่งและกดยืนยันรับของแล้ว รอสแกน QR Code 3 สีตรวจสภาพ
  const inspectingList = allRequests.filter(
    (r) =>
      r.status === 'BORROWED' &&
      (r.return_req_status === 'INSPECTING' || r.return_req_status === 'PARTIAL_CHECK')
  );

  // 4. เกินกำหนด = รายการที่กำลังยืมและเลยวันกำหนดส่งคืน
  const overdueList = allRequests.filter((r) => checkIsOverdue(r));

  // 5. รับคืนแล้ว = รายการที่ตรวจสภาพและอนุมัติรับคืนเสร็จสิ้นแล้ว
  const returnedList = allRequests.filter((r) => r.status === 'RETURNED');

  const displayedRequests = (() => {
    switch (activeFilter) {
      case 'RETURN_REQUEST':
        return returnRequestList;
      case 'WAITING_DROP_OFF':
        return waitingDropOffList;
      case 'INSPECTING':
        return inspectingList;
      case 'OVERDUE':
        return overdueList;
      case 'RETURNED':
        return returnedList;
    }
  })();

  // เปิดหน้าต่างยืนยันรับเรื่องแจ้งขอคืน (แยกปุ่มกำหนดเวลานัดคืนใหม่อยู่ซ้ายล่าง เหมือนหน้าอนุมัติคำขอยืม)
  const openApproveReturnModal = (req: BorrowRequestRecord, startInReschedule = false) => {
    const src = (req.proposed_return_appt || req.return_appointment_date || req.return_date || '').trim();
    const parts = src.split(/\s+/);
    setNewReturnDate(parts[0] || '');
    setNewReturnTime(parts[1] || '13:00');
    setAdminReturnNote('');
    setIsRescheduleMode(startInReschedule || req.return_req_status === 'RESCHEDULE_RETURN');
    setApproveReturnTarget(req);
  };

  // กดยืนยันรับเรื่องขอคืน -> ส่งต่อไปยังแท็บ "ตรวจสอบสภาพอุปกรณ์"
  const handleConfirmApproveReturnRequest = async () => {
    if (!approveReturnTarget) return;
    setSubmittingAction(true);
    try {
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE_RETURN_REQUEST',
          request_id: approveReturnTarget.id,
          admin_note: adminReturnNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถอนุมัติรับเรื่องคืนได้');

      setNotification({
        type: 'success',
        message: `ยืนยันเวลานัดคืน "${approveReturnTarget.title || approveReturnTarget.request_no}" แล้ว — ย้ายไปยังหมวด "รอส่งมอบอุปกรณ์"`,
      });
      setApproveReturnTarget(null);
      setActiveFilter('WAITING_DROP_OFF');
      fetchRequests(true);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmittingAction(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  // กดยืนยันว่าได้รับอุปกรณ์จากผู้ยืมตามเวลานัดแล้ว -> ย้ายไปยังแท็บ "ตรวจสอบสภาพอุปกรณ์"
  const handleConfirmReceivedDropOff = async () => {
    if (!receiveDropOffTarget) return;
    setSubmittingAction(true);
    try {
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CONFIRM_RETURN_RECEIVED',
          request_id: receiveDropOffTarget.id,
          admin_note: receiveDropOffNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถยืนยันการรับมอบอุปกรณ์ได้');

      setNotification({
        type: 'success',
        message: `ยืนยันได้รับอุปกรณ์ "${receiveDropOffTarget.title || receiveDropOffTarget.request_no}" แล้ว — พร้อมตรวจสอบสภาพอุปกรณ์`,
      });
      setReceiveDropOffTarget(null);
      setReceiveDropOffNote('');
      setActiveFilter('INSPECTING');
      fetchRequests(true);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmittingAction(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  // กดส่งเวลานัดคืนใหม่กลับไปหา User
  const handleSendReturnReschedule = async () => {
    if (!approveReturnTarget || !newReturnDate) return;
    setSubmittingAction(true);
    try {
      const composed = newReturnTime ? `${newReturnDate} ${newReturnTime}` : newReturnDate;
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'PROPOSE_RETURN_SCHEDULE',
          request_id: approveReturnTarget.id,
          proposed_return_appt: composed,
          return_note:
            adminReturnNote.trim() ||
            `เจ้าหน้าที่ขอเปลี่ยนเวลานัดรับคืนอุปกรณ์เป็น ${composed}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถส่งข้อเสนอเวลานัดคืนใหม่ได้');

      setNotification({
        type: 'success',
        message: `ส่งเวลานัดรับคืนใหม่ไปยัง "${approveReturnTarget.user_name}" เรียบร้อยแล้ว`,
      });
      setApproveReturnTarget(null);
      fetchRequests(true);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmittingAction(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  const renderBadge = (req: BorrowRequestRecord) => {
    if (req.status === 'RETURNED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          รับคืนแล้ว
        </span>
      );
    }
    if (req.return_req_status === 'PARTIAL_CHECK') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-orange-50 text-orange-800 border border-orange-300">
          <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
          กำลังตรวจสอบสภาพ
        </span>
      );
    }
    if (req.return_req_status === 'WAITING_DROP_OFF') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-teal-50 text-teal-700 border border-teal-300">
          <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
          รอส่งมอบอุปกรณ์
        </span>
      );
    }
    if (req.return_req_status === 'INSPECTING') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-orange-50 text-orange-700 border border-orange-300">
          <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
          รอตรวจสอบสภาพอุปกรณ์
        </span>
      );
    }
    if (req.return_req_status === 'RESCHEDULE_RETURN') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-blue-700 border border-blue-300">
          <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
          รอผู้ยืมยืนยันเวลาคืนใหม่
        </span>
      );
    }
    if (
      req.return_req_status === 'PENDING_INSPECTION' ||
      req.return_req_status === 'CONFIRMED_RETURN_TIME'
    ) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-800 border border-amber-300">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          ผู้ยืมแจ้งขอคืนแล้ว
        </span>
      );
    }
    if (checkIsOverdue(req)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-300">
          <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
          เกินกำหนดส่งคืน
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-200">
        <span className="w-2 h-2 rounded-full bg-indigo-600" />
        รอแจ้งขอคืน
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
            <PackageCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              อนุมัติการรับคืน & ตรวจสอบสภาพอุปกรณ์
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              รับเรื่องแจ้งขอคืน สแกน QR Code ตรวจสอบสภาพความสมบูรณ์ และอนุมัติรับคืนเข้าคลังสต็อก
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchRequests(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 text-slate-700 text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer self-start sm:self-auto shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-emerald-600' : 'text-slate-500'}`} />
          <span>{refreshing ? 'กำลังซิงค์...' : 'ซิงค์รายการรับคืน'}</span>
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

      {/* 2. KPI Summary Cards (5 หมวดตรงกับแท็บด้านล่าง) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {/* Card 1: แจ้งขอคืน */}
        <div
          onClick={() => setActiveFilter('RETURN_REQUEST')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            activeFilter === 'RETURN_REQUEST'
              ? 'bg-indigo-50/80 border-indigo-300 ring-2 ring-indigo-400/20'
              : 'bg-white border-slate-200 hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-indigo-700 uppercase">แจ้งขอคืน</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">
              {returnRequestList.length}
            </span>
            <span className="text-xs text-slate-500 font-bold">รายการ</span>
          </div>
          <p className="text-[11px] text-slate-500 font-medium mt-1">รอนัดตกลงเวลารับคืน</p>
        </div>

        {/* Card 2: รอส่งมอบอุปกรณ์ */}
        <div
          onClick={() => setActiveFilter('WAITING_DROP_OFF')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            activeFilter === 'WAITING_DROP_OFF'
              ? 'bg-teal-50/80 border-teal-300 ring-2 ring-teal-400/20'
              : 'bg-white border-slate-200 hover:border-teal-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-teal-700 uppercase">รอส่งมอบอุปกรณ์</span>
            <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-600 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">
              {waitingDropOffList.length}
            </span>
            <span className="text-xs text-slate-500 font-bold">รายการ</span>
          </div>
          <p className="text-[11px] text-teal-600 font-medium mt-1">รอผู้ใช้นำของมาส่งตามเวลา</p>
        </div>

        {/* Card 3: ตรวจสอบสภาพอุปกรณ์ */}
        <div
          onClick={() => setActiveFilter('INSPECTING')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            activeFilter === 'INSPECTING'
              ? 'bg-orange-50/80 border-orange-300 ring-2 ring-orange-400/20'
              : 'bg-white border-slate-200 hover:border-orange-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-orange-700 uppercase">ตรวจสอบสภาพอุปกรณ์</span>
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <ClipboardCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">
              {inspectingList.length}
            </span>
            <span className="text-xs text-slate-500 font-bold">รายการ</span>
          </div>
          <p className="text-[11px] text-orange-600 font-medium mt-1">รอสแกน QR ตรวจสภาพก่อนรับคืน</p>
        </div>

        {/* Card 3: เกินกำหนด */}
        <div
          onClick={() => setActiveFilter('OVERDUE')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            activeFilter === 'OVERDUE'
              ? 'bg-rose-50/80 border-rose-300 ring-2 ring-rose-400/20'
              : 'bg-white border-slate-200 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-rose-700 uppercase">เกินกำหนด</span>
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">
              {overdueList.length}
            </span>
            <span className="text-xs text-slate-500 font-bold">รายการ</span>
          </div>
          <p className="text-[11px] text-rose-600 font-medium mt-1">เลยวันกำหนดคืนตามสัญญา</p>
        </div>

        {/* Card 4: รับคืนแล้ว */}
        <div
          onClick={() => setActiveFilter('RETURNED')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            activeFilter === 'RETURNED'
              ? 'bg-emerald-50/80 border-emerald-300 ring-2 ring-emerald-400/20'
              : 'bg-white border-slate-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-emerald-700 uppercase">รับคืนแล้ว</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">
              {returnedList.length}
            </span>
            <span className="text-xs text-slate-500 font-bold">รายการ</span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium mt-1">ตรวจสภาพและคืนสต็อกแล้ว</p>
        </div>
      </div>

      {/* 3. Search & 4 Filter Tabs (ตัด พร้อมส่งมอบ ออกแล้ว) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="ค้นหาชื่อรายการ, รหัสคำขอ, ชื่อนักศึกษา, หรือรหัสอุปกรณ์..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-10 py-3 bg-white border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 shadow-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveFilter('RETURN_REQUEST')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
              activeFilter === 'RETURN_REQUEST'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            แจ้งขอคืน ({returnRequestList.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('WAITING_DROP_OFF')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
              activeFilter === 'WAITING_DROP_OFF'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            รอส่งมอบอุปกรณ์ ({waitingDropOffList.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('INSPECTING')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
              activeFilter === 'INSPECTING'
                ? 'bg-orange-500 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            ตรวจสอบสภาพอุปกรณ์ ({inspectingList.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('OVERDUE')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
              activeFilter === 'OVERDUE'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            เกินกำหนด ({overdueList.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('RETURNED')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
              activeFilter === 'RETURNED'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            รับคืนแล้ว ({returnedList.length})
          </button>
        </div>
      </div>

      {/* 4. Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-black text-slate-700 bg-slate-50/70">
                <th className="px-6 py-5">ชื่อรายการ / คำขอ</th>
                <th className="px-6 py-5">ผู้ถือครองอุปกรณ์</th>
                <th className="px-6 py-5">รายการอุปกรณ์</th>
                <th className="px-6 py-5">กำหนดคืน & เวลานัดคืน</th>
                <th className="px-6 py-5 text-center">สถานะ</th>
                <th className="px-6 py-5 text-center min-w-[210px]">การจัดการของเจ้าหน้าที่</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-20 text-center text-slate-400 text-xs font-medium">
                    <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    กำลังโหลดข้อมูลการรับคืน...
                  </td>
                </tr>
              ) : displayedRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-20 text-center text-slate-400">
                    <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
                      <PackageCheck className="w-8 h-8" />
                    </div>
                    <p className="text-base font-extrabold text-slate-700">ไม่พบรายการในหมวดหมู่นี้</p>
                    <p className="text-xs text-slate-400 mt-1">
                      สามารถสลับแท็บด้านบนเพื่อดูรายการหมวดอื่นได้
                    </p>
                  </td>
                </tr>
              ) : (
                displayedRequests.map((req) => {
                  const items = parseItems(req.items_json);
                  const overdue = checkIsOverdue(req);
                  const isInInspectStage =
                    req.return_req_status === 'INSPECTING' ||
                    req.return_req_status === 'PARTIAL_CHECK';

                  return (
                    <tr
                      key={req.id}
                      className={`transition-colors hover:bg-slate-50/80 ${
                        overdue ? 'bg-rose-50/25' : ''
                      }`}
                    >
                      <td className="px-6 py-4.5">
                        <div className="space-y-1">
                          <span className="font-black text-slate-900 text-sm sm:text-base block">
                            {req.title || req.equipment_name}
                          </span>
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] font-bold text-slate-600">
                            {req.request_no}
                          </span>
                          {req.return_note && (
                            <p className="text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 max-w-xs truncate">
                              หมายเหตุ: {req.return_note}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 font-extrabold text-slate-900 text-xs">
                            <User className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>{req.user_name}</span>
                          </div>
                          <p className="text-[11px] font-mono text-slate-500 font-bold pl-5">
                            {req.user_student_id}
                          </p>
                          {(req as any).user_phone && (
                            <p className="text-[11px] text-slate-400 pl-5 flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              <span>{(req as any).user_phone}</span>
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4.5">
                        {items.length > 0 ? (
                          <div className="space-y-1">
                            <div className="flex flex-wrap gap-1.5 max-w-xs">
                              {items.slice(0, 2).map((it, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700"
                                >
                                  <span className="truncate max-w-[110px]">{it.name}</span>
                                  <span className="text-indigo-600 font-extrabold">x{it.quantity}</span>
                                </span>
                              ))}
                              {items.length > 2 && (
                                <span className="px-2 py-0.5 rounded-lg text-xs font-black bg-indigo-50 text-indigo-600 border border-indigo-200">
                                  +{items.length - 2} รายการ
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

                      <td className="px-6 py-4.5">
                        <div className="space-y-1 text-xs font-bold">
                          <div className={`flex items-center gap-1.5 ${overdue ? 'text-rose-700 font-black' : 'text-slate-700'}`}>
                            <Calendar className="w-3.5 h-3.5 shrink-0" />
                            <span>กำหนดคืน: {req.return_date || '-'}</span>
                          </div>
                          {req.return_appointment_date && (
                            <p className="text-[11px] font-black text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
                              นัดส่งคืน: {req.return_appointment_date}
                            </p>
                          )}
                          {req.return_req_status === 'RESCHEDULE_RETURN' && req.proposed_return_appt && (
                            <p className="text-[11px] font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 block">
                              เสนอเวลาคืนใหม่: {req.proposed_return_appt}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4.5 text-center">{renderBadge(req)}</td>

                      <td className="px-6 py-4.5 text-center">
                        {req.status === 'BORROWED' ? (
                          <div className="flex items-center justify-center gap-2 flex-wrap">
                            {isInInspectStage ? (
                              /* อยู่ในหมวด "ตรวจสอบสภาพอุปกรณ์" -> ปุ่มสีส้ม สแกน QR ตรวจสภาพ */
                              <button
                                type="button"
                                onClick={() => setInspectTarget(req)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black shadow-sm shadow-orange-500/20 active:scale-95 transition-all cursor-pointer"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                <span>
                                  {req.return_req_status === 'PARTIAL_CHECK'
                                    ? 'ตรวจสอบสภาพต่อ'
                                    : 'ตรวจสอบสภาพอุปกรณ์'}
                                </span>
                              </button>
                            ) : req.return_req_status === 'WAITING_DROP_OFF' ? (
                              /* อยู่ในหมวด "รอส่งมอบอุปกรณ์" -> เมื่อผู้ใช้นำของมาส่งตามเวลาแล้ว กดยืนยันว่าได้รับอุปกรณ์แล้ว */
                              <button
                                type="button"
                                onClick={() => {
                                  setReceiveDropOffNote('');
                                  setReceiveDropOffTarget(req);
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-sm shadow-teal-500/20 active:scale-95 transition-all cursor-pointer"
                              >
                                <Package className="w-3.5 h-3.5" />
                                <span>ยืนยันได้รับอุปกรณ์แล้ว</span>
                              </button>
                            ) : (
                              /* อยู่ในหมวด "แจ้งขอคืน" -> ปุ่มอนุมัติเวลานัดคืน (หรือแก้ไขเวลานัดคืน) */
                              <button
                                type="button"
                                onClick={() => openApproveReturnModal(req)}
                                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-white text-xs font-black shadow-sm active:scale-95 transition-all cursor-pointer ${
                                  req.return_req_status === 'RESCHEDULE_RETURN'
                                    ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20'
                                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                <span>
                                  {req.return_req_status === 'RESCHEDULE_RETURN'
                                    ? 'แก้ไขเวลานัดคืน'
                                    : 'อนุมัติแจ้งคืน'}
                                </span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setDetailTarget(req)}
                              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                              title="ดูรายละเอียด"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDetailTarget(req)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-500" />
                            <span>ดูข้อมูลการคืน</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: ยืนยันรับเรื่องแจ้งขอคืน (ซ้ายล่าง = กำหนดเวลานัดคืนใหม่, ขวาล่าง = ยืนยันส่งไปตรวจสอบสภาพ) */}
      {approveReturnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-auto">
            <div
              className={`h-2 ${
                isRescheduleMode
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-500'
              }`}
            />
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                      isRescheduleMode
                        ? 'bg-blue-50 text-blue-600 border-blue-200'
                        : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                    }`}
                  >
                    {isRescheduleMode ? (
                      <Clock className="w-6 h-6" />
                    ) : (
                      <CheckCircle2 className="w-7 h-7" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      {isRescheduleMode
                        ? 'กำหนดวัน-เวลานัดรับคืนใหม่'
                        : 'ยืนยันการรับเรื่องขอคืนอุปกรณ์'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isRescheduleMode
                        ? 'เลือกวัน-เวลาที่สะดวกแล้วส่งกลับไปให้ผู้ยืมกดยืนยัน'
                        : 'เมื่อยืนยันเวลานัดแล้ว รายการจะย้ายไปยังหมวด "รอส่งมอบอุปกรณ์"'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setApproveReturnTarget(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">ชื่อรายการ:</span>
                  <span className="font-extrabold text-slate-900 text-right">
                    {approveReturnTarget.title || approveReturnTarget.request_no}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">ผู้คืนอุปกรณ์:</span>
                  <span className="font-extrabold text-slate-900 text-right">
                    {approveReturnTarget.user_name} ({approveReturnTarget.user_student_id})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">กำหนดส่งคืน:</span>
                  <span className="font-extrabold text-indigo-700">
                    {approveReturnTarget.return_date || '-'}
                  </span>
                </div>
                {approveReturnTarget.return_appointment_date && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-bold">เวลานัดคืนที่ผู้ยืมแจ้ง:</span>
                    <span className="font-extrabold text-orange-700">
                      {approveReturnTarget.return_appointment_date}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">จำนวนอุปกรณ์รวม:</span>
                  <span className="font-extrabold text-slate-900">
                    {approveReturnTarget.quantity} ชิ้น
                  </span>
                </div>
              </div>

              {isRescheduleMode && (
                <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-3 animate-in fade-in duration-150">
                  <span className="text-xs font-black text-blue-900 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-blue-600" />
                    ระบุวัน-เวลานัดรับคืนใหม่ที่สะดวก:
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        วันที่นัดรับคืนใหม่
                      </label>
                      <input
                        type="date"
                        value={newReturnDate}
                        onChange={(e) => setNewReturnDate(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        เวลานัดรับคืนใหม่
                      </label>
                      <input
                        type="time"
                        value={newReturnTime}
                        onChange={(e) => setNewReturnTime(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isRescheduleMode
                    ? 'เหตุผลที่ขอเลื่อนเวลานัดคืน / ข้อความถึงผู้ยืม:'
                    : 'ข้อความบันทึกเพิ่มเติม (ไม่บังคับ):'}
                </label>
                <textarea
                  rows={2}
                  value={adminReturnNote}
                  onChange={(e) => setAdminReturnNote(e.target.value)}
                  placeholder={
                    isRescheduleMode
                      ? 'เช่น ช่วงเช้าเจ้าหน้าที่ติดสอน ขอเลื่อนเป็นช่วงบ่ายแทนนะครับ...'
                      : 'เช่น ให้นำอุปกรณ์มาวางที่โต๊ะตรวจเช็ค FabLab ได้เลย...'
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                {/* ซ้ายล่าง: ปุ่มกำหนดเวลานัดคืนใหม่แยกต่างหาก */}
                {!isRescheduleMode ? (
                  <button
                    type="button"
                    onClick={() => setIsRescheduleMode(true)}
                    disabled={submittingAction}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black transition-all cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>กำหนดเวลานัดคืนใหม่</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsRescheduleMode(false)}
                    disabled={submittingAction}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                  >
                    ← กลับหน้าอนุมัติปกติ
                  </button>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setApproveReturnTarget(null)}
                    disabled={submittingAction}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    ยกเลิก
                  </button>

                  {!isRescheduleMode ? (
                    <button
                      type="button"
                      disabled={submittingAction}
                      onClick={handleConfirmApproveReturnRequest}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md shadow-emerald-500/20 cursor-pointer"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>{submittingAction ? 'กำลังบันทึก...' : 'ยืนยันรับเรื่องคืน'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submittingAction}
                      onClick={handleSendReturnReschedule}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-md shadow-blue-500/20 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>ส่งเวลานัดคืนใหม่</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1.5: ยืนยันว่าได้รับอุปกรณ์คืนจากผู้ยืมตามเวลานัดแล้ว (กลางจอ) -> ส่งเข้าสู่ตรวจสอบสภาพอุปกรณ์ */}
      {receiveDropOffTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-auto">
            <div className="h-2 bg-gradient-to-r from-teal-500 to-emerald-500" />
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 border border-teal-200 flex items-center justify-center shrink-0">
                    <Package className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      ยืนยันว่าได้รับอุปกรณ์คืนแล้ว
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      ผู้ยืมนำอุปกรณ์มาส่งมอบตามเวลานัดแล้ว ยืนยันเพื่อส่งต่อไปยังหมวด "ตรวจสอบสภาพอุปกรณ์"
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiveDropOffTarget(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">ชื่อรายการ:</span>
                  <span className="font-extrabold text-slate-900 text-right">
                    {receiveDropOffTarget.title || receiveDropOffTarget.request_no}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">ผู้นำส่งคืน:</span>
                  <span className="font-extrabold text-teal-700 text-right">
                    {receiveDropOffTarget.user_name} ({receiveDropOffTarget.user_student_id})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">เวลานัดส่งคืน:</span>
                  <span className="font-extrabold text-slate-900">
                    {receiveDropOffTarget.return_appointment_date || receiveDropOffTarget.return_date || '-'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">จำนวนอุปกรณ์รวม:</span>
                  <span className="font-extrabold text-slate-900">
                    {receiveDropOffTarget.quantity} ชิ้น
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  บันทึกหมายเหตุการรับมอบของ (ไม่บังคับ):
                </label>
                <textarea
                  rows={2}
                  value={receiveDropOffNote}
                  onChange={(e) => setReceiveDropOffNote(e.target.value)}
                  placeholder="เช่น ได้รับอุปกรณ์ไว้ที่จุดรับคืนแล้ว รอตรวจสอบสภาพ..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setReceiveDropOffTarget(null)}
                  disabled={submittingAction}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={handleConfirmReceivedDropOff}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-md shadow-teal-500/20 cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>{submittingAction ? 'กำลังบันทึก...' : 'ยืนยันได้รับอุปกรณ์แล้ว'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: สแกน QR Code 3 สี ตรวจสอบสภาพอุปกรณ์ & อนุมัติรับคืน */}
      <ReturnInspectionModal
        isOpen={Boolean(inspectTarget)}
        request={inspectTarget}
        onClose={() => setInspectTarget(null)}
        onCompleted={(msg) => {
          setNotification({ type: 'success', message: msg });
          fetchRequests(true);
          setTimeout(() => setNotification(null), 5000);
        }}
      />

      {/* MODAL 3: ดูข้อมูลคำขอและการคืน */}
      {detailTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="h-2 bg-gradient-to-r from-emerald-500 to-indigo-600 shrink-0" />
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {detailTarget.title || detailTarget.equipment_name}
                </h3>
                <p className="text-xs font-mono text-slate-500">{detailTarget.request_no}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <p>
                  <span className="text-slate-500 font-bold">ผู้ยืม: </span>
                  <span className="font-extrabold text-slate-900">
                    {detailTarget.user_name} ({detailTarget.user_student_id})
                  </span>
                </p>
                <p>
                  <span className="text-slate-500 font-bold">วันที่รับอุปกรณ์: </span>
                  <span className="font-bold text-slate-800">{detailTarget.borrow_date}</span>
                </p>
                <p>
                  <span className="text-slate-500 font-bold">กำหนดส่งคืน: </span>
                  <span className="font-bold text-indigo-700">{detailTarget.return_date}</span>
                </p>
                {detailTarget.admin_note && (
                  <p className="pt-1 text-emerald-800 font-semibold">
                    บันทึกผลการตรวจสอบ: {detailTarget.admin_note}
                  </p>
                )}
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {parseItems(detailTarget.items_json).map((it, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between">
                    <div>
                      <span className="font-extrabold text-slate-900">{it.name}</span>
                      <span className="ml-2 font-mono text-[11px] text-slate-500">({it.code || '-'})</span>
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
                onClick={() => setDetailTarget(null)}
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
