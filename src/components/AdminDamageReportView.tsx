'use client';

import React, { useState, useEffect } from 'react';
import {
  AlertOctagon, Search, RefreshCw, Eye, Trash2, X, CheckCircle2,
  AlertCircle, Package, Clock, Wrench, User, Phone, Calendar,
  AlertTriangle, Check, CalendarClock, QrCode, Plus, Minus, RotateCcw
} from 'lucide-react';
import { BorrowRequestRecord } from './EquipmentReservationView';
import {
  DamageReportRecord,
  DamageProgressStepper,
  renderDamageStatusBadge,
  renderIssueTypeBadge,
  renderRequestActionBadge,
  renderScheduleStatusBadge,
  getResolutionLabel,
} from './DamageReportShared';

interface AdminDamageReportViewProps {
  currentUser?: any;
}

type StatusFilter = 'ALL' | 'OPEN' | 'CHECK_ITEMS' | 'IN_PROGRESS' | 'RESOLVED';

export default function AdminDamageReportView({ currentUser }: AdminDamageReportViewProps) {
  const [mainTab, setMainTab] = useState<'DAMAGE' | 'OVERDUE'>('DAMAGE');
  const [reports, setReports] = useState<DamageReportRecord[]>([]);
  const [overdueRequests, setOverdueRequests] = useState<BorrowRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modal จัดการเคสสำหรับ Admin (3 ขั้น: 1. นัดหมายเวลา -> 2. รับอุปกรณ์เข้าตรวจ -> 3. ตรวจสอบว่าชำรุดจริงหรือไม่)
  const [manageTarget, setManageTarget] = useState<DamageReportRecord | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [resolutionType, setResolutionType] = useState('DAMAGED_CONFIRMED');
  const [damagedQty, setDamagedQty] = useState(1);
  const [receivedQty, setReceivedQty] = useState(0);
  const [receiveStepDone, setReceiveStepDone] = useState(false);
  const [checkCodeInput, setCheckCodeInput] = useState('');
  const [checkScanFeedback, setCheckScanFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [showProposeSchedule, setShowProposeSchedule] = useState(false);
  const [proposeDate, setProposeDate] = useState('');
  const [proposeTime, setProposeTime] = useState('10:00');
  const [proposeNote, setProposeNote] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [isPartialConfirmOpen, setIsPartialConfirmOpen] = useState(false);

  // Modal ดูรายละเอียด & ยืนยันลบ
  const [detailTarget, setDetailTarget] = useState<DamageReportRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DamageReportRecord | null>(null);

  const fetchData = async (showAnim = false) => {
    try {
      if (showAnim) setRefreshing(true);
      else setLoading(true);

      const searchParam = search.trim() ? `&search=${encodeURIComponent(search.trim())}` : '';
      const [damageRes, borrowRes] = await Promise.all([
        fetch(`/api/damage-reports?t=${Date.now()}${searchParam}`, { cache: 'no-store' }),
        fetch(`/api/borrow?status=BORROWED&t=${Date.now()}`, { cache: 'no-store' }),
      ]);

      const damageData = await damageRes.json();
      const borrowData = await borrowRes.json();

      if (damageData.reports) {
        setReports(damageData.reports);
      }

      if (borrowData.requests) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const overdue = (borrowData.requests as BorrowRequestRecord[]).filter((req) => {
          if (!req.return_date) return false;
          const due = new Date(req.return_date);
          due.setHours(0, 0, 0, 0);
          return due < today;
        });
        setOverdueRequests(overdue);
      }
    } catch (err) {
      console.error('Failed to fetch damage & overdue data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  const openManageModal = (rep: DamageReportRecord) => {
    setManageTarget(rep);
    setAdminNote(rep.admin_note || '');
    setResolutionType(
      rep.resolution_type === 'FIXED_RESTORED' ? 'FIXED_RESTORED' : 'DAMAGED_CONFIRMED'
    );
    setDamagedQty(
      rep.resolution_type === 'FIXED_RESTORED'
        ? 0
        : rep.damaged_confirmed_qty && rep.damaged_confirmed_qty > 0
        ? rep.damaged_confirmed_qty
        : rep.quantity
    );
    setReceivedQty(rep.received_qty ?? 0);
    setReceiveStepDone(
      rep.issue_type === 'LOST' || (rep.received_qty ?? 0) >= (rep.quantity || 1)
    );
    setCheckCodeInput('');
    setCheckScanFeedback(null);
    setShowProposeSchedule(false);
    setIsPartialConfirmOpen(false);
    const baseAppt = rep.proposed_appointment_date || rep.appointment_date || '';
    setProposeDate(baseAppt.split(' ')[0] || '');
    setProposeTime(baseAppt.split(' ')[1] || '10:00');
    setProposeNote('');
  };

  const handleAdminSchedule = async (scheduleAction: 'CONFIRM_APPOINTMENT' | 'PROPOSE_APPOINTMENT') => {
    if (!manageTarget) return;
    if (scheduleAction === 'PROPOSE_APPOINTMENT' && !proposeDate) {
      setNotification({ type: 'error', message: 'กรุณาเลือกวันที่นัดหมายที่ต้องการเสนอใหม่' });
      return;
    }

    setSavingSchedule(true);
    try {
      const res = await fetch('/api/damage-reports', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: manageTarget.id,
          scheduleAction,
          proposed_appointment_date: proposeDate
            ? proposeTime
              ? `${proposeDate} ${proposeTime}`
              : proposeDate
            : undefined,
          schedule_note: proposeNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถบันทึกเวลานัดหมายได้');

      setNotification({ type: 'success', message: data.message });
      if (data.report) {
        setManageTarget({ ...manageTarget, ...data.report });
        setDamagedQty(data.report.quantity ?? manageTarget.quantity);
        setReceivedQty(data.report.received_qty ?? 0);
        setReceiveStepDone(
          data.report.issue_type === 'LOST' ||
            (data.report.received_qty ?? 0) >= (data.report.quantity || 1)
        );
        setCheckCodeInput('');
        setCheckScanFeedback(null);
      }
      setShowProposeSchedule(false);
      fetchData(true);
      setTimeout(() => setNotification(null), 5000);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleCheckScan = () => {
    if (!manageTarget) return;
    const scanned = checkCodeInput.trim();
    if (!scanned) return;
    const expectedCode = String(manageTarget.equipment_code || '').trim();
    if (expectedCode && scanned.toLowerCase() !== expectedCode.toLowerCase()) {
      setCheckScanFeedback({
        type: 'error',
        text: `รหัส QR (${scanned}) ไม่ตรงกับอุปกรณ์ในรายการนี้ (${expectedCode})`,
      });
      return;
    }
    if (receivedQty >= manageTarget.quantity) {
      setCheckScanFeedback({
        type: 'success',
        text: `เช็กของครบจำนวน ${manageTarget.quantity} ${manageTarget.equipment_unit || 'ชิ้น'} แล้ว`,
      });
      setCheckCodeInput('');
      return;
    }
    const next = Math.min(manageTarget.quantity, receivedQty + 1);
    setReceivedQty(next);
    setCheckScanFeedback({
      type: 'success',
      text: `เช็กของตรงตามรายการ (${next} / ${manageTarget.quantity} ${manageTarget.equipment_unit || 'ชิ้น'})`,
    });
    setCheckCodeInput('');
  };

  const handleSaveReceiveStep = async (proceedToInspect: boolean, confirmedPartial = false) => {
    if (!manageTarget) return;
    if (proceedToInspect && receivedQty < manageTarget.quantity && !confirmedPartial) {
      setIsPartialConfirmOpen(true);
      return;
    }

    setSaving(true);
    try {
      const isPartial = proceedToInspect && receivedQty < manageTarget.quantity;
      const res = await fetch('/api/damage-reports', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: manageTarget.id,
          status: 'INVESTIGATING',
          received_qty: receivedQty,
          confirmPartialReceive: isPartial,
          syncEquipmentAction: 'NONE',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกยอดรับเข้าไม่สำเร็จ');

      setIsPartialConfirmOpen(false);
      if (data.report) {
        setManageTarget({ ...manageTarget, ...data.report });
      }
      if (proceedToInspect) {
        if (receivedQty === 0) {
          setNotification({
            type: 'success',
            message: data.message || 'ตีกลับอุปกรณ์ทั้งหมดเข้ารายการยืมเรียบร้อยแล้ว',
          });
          setManageTarget(null);
        } else {
          setDamagedQty(receivedQty);
          setReceiveStepDone(true);
          setNotification({
            type: 'success',
            message:
              data.message ||
              'ยืนยันรับอุปกรณ์เข้าตรวจสอบแล้ว — กรุณาตรวจสอบว่าชำรุดจริงหรือไม่',
          });
        }
      } else {
        setNotification({
          type: 'success',
          message: `บันทึกยอดรับเข้าตรวจสอบบางส่วน (${receivedQty}/${manageTarget.quantity}) เรียบร้อยแล้ว`,
        });
        setManageTarget(null);
      }
      fetchData(true);
      setTimeout(() => setNotification(null), 5000);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const submitManage = async (targetStatus: 'INVESTIGATING' | 'RESOLVED') => {
    if (!manageTarget) return;

    if (
      targetStatus === 'RESOLVED' &&
      manageTarget.issue_type !== 'LOST' &&
      receivedQty < manageTarget.quantity
    ) {
      setNotification({
        type: 'error',
        message: `กรุณาเช็กจำนวนของที่นำมาตรวจสอบให้ครบ (${receivedQty}/${manageTarget.quantity}) ก่อนปิดงาน`,
      });
      return;
    }

    const effectiveDamaged =
      manageTarget.quantity > 1
        ? Math.max(0, Math.min(manageTarget.quantity, damagedQty))
        : resolutionType === 'DAMAGED_CONFIRMED'
        ? 1
        : 0;
    const effectiveNormal = Math.max(0, manageTarget.quantity - effectiveDamaged);

    setSaving(true);
    try {
      const res = await fetch('/api/damage-reports', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: manageTarget.id,
          status: targetStatus,
          admin_note: adminNote.trim(),
          resolution_type: targetStatus === 'RESOLVED' ? resolutionType : null,
          damaged_confirmed_qty: targetStatus === 'RESOLVED' ? effectiveDamaged : 0,
          normal_confirmed_qty: targetStatus === 'RESOLVED' ? effectiveNormal : 0,
          received_qty: receivedQty,
          syncEquipmentAction: targetStatus === 'RESOLVED' ? 'AUTO' : 'NONE',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'อัปเดตไม่สำเร็จ');

      setNotification({
        type: 'success',
        message:
          targetStatus === 'INVESTIGATING'
            ? 'บันทึกความคืบหน้าไว้ในสถานะ "กำลังตรวจสอบ" เรียบร้อยแล้ว'
            : data.message || 'อัปเดตสถานะรายงานชำรุดเรียบร้อยแล้ว',
      });
      setManageTarget(null);
      fetchData(true);
      setTimeout(() => setNotification(null), 5000);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveManage = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitManage('RESOLVED');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/damage-reports?id=${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ลบรายงานไม่สำเร็จ');

      setNotification({ type: 'success', message: 'ลบรายการแจ้งชำรุดเรียบร้อยแล้ว' });
      setDeleteTarget(null);
      fetchData(true);
      setTimeout(() => setNotification(null), 5000);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const needsItemCheck = (r: DamageReportRecord) =>
    (r.status === 'INVESTIGATING' || r.status === 'REPAIRING') &&
    r.issue_type !== 'LOST' &&
    (r.received_qty ?? 0) < (r.quantity || 1);

  const totalCount = reports.length;
  const openCount = reports.filter((r) => r.status === 'OPEN').length;
  const checkItemsCount = reports.filter((r) => needsItemCheck(r)).length;
  const inProgressCount = reports.filter(
    (r) => (r.status === 'INVESTIGATING' || r.status === 'REPAIRING') && !needsItemCheck(r)
  ).length;
  const resolvedCount = reports.filter((r) => r.status === 'RESOLVED').length;

  const displayedReports = reports.filter((r) => {
    if (statusFilter === 'OPEN') return r.status === 'OPEN';
    if (statusFilter === 'CHECK_ITEMS') return needsItemCheck(r);
    if (statusFilter === 'IN_PROGRESS')
      return (r.status === 'INVESTIGATING' || r.status === 'REPAIRING') && !needsItemCheck(r);
    if (statusFilter === 'RESOLVED') return r.status === 'RESOLVED';
    return true;
  });

  const getOverdueDays = (returnDateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(returnDateStr);
    due.setHours(0, 0, 0, 0);
    const diffMs = today.getTime() - due.getTime();
    return Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
  };

  const filterPills: Array<{ key: StatusFilter; label: string; count: number; dot?: string }> = [
    { key: 'ALL', label: 'ทั้งหมด', count: totalCount },
    { key: 'OPEN', label: 'รอนัดหมาย', count: openCount, dot: 'bg-amber-500' },
    { key: 'CHECK_ITEMS', label: 'ตรวจสอบอุปกรณ์', count: checkItemsCount, dot: 'bg-indigo-500' },
    { key: 'IN_PROGRESS', label: 'กำลังตรวจสอบ', count: inProgressCount, dot: 'bg-blue-500' },
    { key: 'RESOLVED', label: 'ปิดงานแล้ว', count: resolvedCount, dot: 'bg-emerald-500' },
  ];

  const getStageButtonMeta = (rep: DamageReportRecord) => {
    if (rep.status === 'OPEN') {
      return {
        label: 'นัดหมายเวลา',
        icon: CalendarClock,
        cls: 'bg-sky-600 hover:bg-sky-700 shadow-sky-500/20',
      };
    }
    if (rep.issue_type !== 'LOST' && (rep.received_qty ?? 0) < (rep.quantity || 1)) {
      return {
        label: 'ตรวจสอบอุปกรณ์',
        icon: QrCode,
        cls: 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20',
      };
    }
    return {
      label: 'สรุปผลตรวจ',
      icon: Wrench,
      cls: 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/20',
    };
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* 1. Hero Header + Main Tab Switcher */}
      <div className="relative overflow-hidden bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-rose-500/10 blur-2xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-600 to-orange-500 text-white flex items-center justify-center shadow-md shadow-rose-500/25 shrink-0">
              <AlertOctagon className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                จัดการแจ้งชำรุด &amp; เกินกำหนดคืน
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                นัดหมายรับอุปกรณ์ เช็กความครบถ้วน ตรวจสอบสภาพ และซิงค์สต็อกคลังอัตโนมัติ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl w-fit">
            <button
              type="button"
              onClick={() => setMainTab('DAMAGE')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                mainTab === 'DAMAGE'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
              <span>รายการแจ้งชำรุด</span>
              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px]">
                {openCount + checkItemsCount + inProgressCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab('OVERDUE')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                mainTab === 'OVERDUE'
                  ? 'bg-white text-amber-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>เกินกำหนดส่งคืน</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px]">
                {overdueRequests.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs font-bold shadow-xs animate-in fade-in ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button type="button" onClick={() => setNotification(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {mainTab === 'DAMAGE' ? (
        <>
          {/* 2. Unified Filter Pills + Search */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {filterPills.map((pill) => {
                const active = statusFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setStatusFilter(pill.key)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200/80'
                    }`}
                  >
                    {pill.dot && <span className={`w-2 h-2 rounded-full ${pill.dot}`} />}
                    <span>{pill.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                        active ? 'bg-white/20 text-white' : 'bg-white text-slate-700 border border-slate-200'
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 flex-1 lg:max-w-sm">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่ออุปกรณ์, รหัส, ผู้แจ้ง, เลขใบยืม..."
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:bg-white focus:border-rose-400"
                />
              </div>
              <button
                type="button"
                onClick={() => fetchData(true)}
                title="รีเฟรชข้อมูล"
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-rose-600' : ''}`} />
              </button>
            </div>
          </div>

          {/* 3. Card-List Rows */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
            {loading ? (
              <div className="py-16 text-center text-slate-400 text-xs font-medium">
                <div className="w-8 h-8 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                กำลังโหลดข้อมูลรายการแจ้งชำรุด...
              </div>
            ) : displayedReports.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs font-medium space-y-2">
                <Package className="w-11 h-11 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-500">ไม่มีรายการแจ้งอุปกรณ์ชำรุดในหมวดนี้</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {displayedReports.map((rep) => {
                  const stageBtn = getStageButtonMeta(rep);
                  const StageIcon = stageBtn.icon;
                  return (
                    <div
                      key={rep.id}
                      className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      {/* Left: Equipment + Reporter + Badges */}
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                          {rep.image_url || rep.equipment_image_url ? (
                            <img
                              src={rep.image_url || rep.equipment_image_url || ''}
                              alt={rep.equipment_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className="w-6 h-6 text-slate-400" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-black text-slate-900 text-sm sm:text-base">
                              {rep.equipment_name}
                            </h4>
                            {rep.equipment_code && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-[10px] font-bold text-slate-600">
                                {rep.equipment_code}
                              </span>
                            )}
                            {rep.request_no && (
                              <span className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 font-mono text-[10px] font-bold text-indigo-700">
                                {rep.request_no}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-slate-500 flex-wrap">
                            <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                              <User className="w-3.5 h-3.5 text-rose-500" />
                              {rep.user_name || '-'} ({rep.user_student_id || '-'})
                            </span>
                            {rep.user_phone && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {rep.user_phone}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            {renderIssueTypeBadge(rep.issue_type)}
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                              {rep.quantity} {rep.equipment_unit || 'ชิ้น'}
                            </span>
                            {renderRequestActionBadge(rep.request_action, rep.replacement_delivered)}
                            {rep.request_action === 'REPLACE_NEW' && !rep.replacement_delivered && (
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${
                                  Number(rep.equipment_available ?? 0) >= rep.quantity
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                คลัง: {rep.equipment_available ?? 0} {rep.equipment_unit || 'ชิ้น'}
                              </span>
                            )}
                            {renderScheduleStatusBadge(
                              rep.schedule_status,
                              rep.proposed_appointment_date || rep.appointment_date,
                              rep.request_action
                            )}
                          </div>

                          <p className="text-xs text-slate-600 line-clamp-1">{rep.description || '-'}</p>
                        </div>
                      </div>

                      {/* Right: Status + Stage Action */}
                      <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                        <div>{renderDamageStatusBadge(rep.status)}</div>

                        <div className="flex items-center gap-2">
                          {rep.status !== 'RESOLVED' ? (
                            <button
                              type="button"
                              onClick={() => openManageModal(rep)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-black shadow-sm cursor-pointer ${stageBtn.cls}`}
                            >
                              <StageIcon className="w-3.5 h-3.5" />
                              <span>{stageBtn.label}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rep)}
                              title="ลบประวัติ"
                              className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDetailTarget(rep)}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                            title="ดูรายละเอียด"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        /* TAB 2: รายการยืมที่เกินกำหนดส่งคืน */
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50/70">
                  <th className="px-6 py-4">รายการยืม / รหัสคำขอ</th>
                  <th className="px-6 py-4">ผู้ยืม &amp; เบอร์ติดต่อ</th>
                  <th className="px-6 py-4">กำหนดส่งคืน</th>
                  <th className="px-6 py-4 text-center">เกินกำหนด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                {overdueRequests.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-16 text-center text-slate-400 font-medium text-xs">
                      <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
                      <span>เยี่ยมมาก! ไม่มีรายการยืมที่เกินกำหนดส่งคืนในขณะนี้</span>
                    </td>
                  </tr>
                ) : (
                  overdueRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-rose-50/30 transition-colors">
                      <td className="px-6 py-4">
                        <p className="font-black text-slate-900">{req.title || req.equipment_name}</p>
                        <p className="text-[11px] font-mono font-bold text-slate-500 mt-0.5">
                          {req.request_no} • จำนวน {req.quantity} ชิ้น
                        </p>
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <p className="font-extrabold text-slate-900">
                          {req.user_name} ({req.user_student_id})
                        </p>
                        {(req as any).user_phone && (
                          <p className="text-slate-500 mt-0.5 flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            <span>{(req as any).user_phone}</span>
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs font-bold text-rose-700">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{req.return_date}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-300">
                          เลยกำหนด {getOverdueDays(req.return_date)} วัน
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL 1: จัดการเคส (แยก 3 หน้าต่างชัดเจน: 1. นัดหมายเวลา -> 2. รับของเข้าตรวจ -> 3. ตรวจสภาพจริง) */}
      {manageTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
            <div className="h-2 bg-gradient-to-r from-rose-600 to-blue-600 shrink-0" />
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    {manageTarget.equipment_name}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-200/80 text-slate-700">
                    {manageTarget.status === 'OPEN'
                      ? 'ขั้นที่ 1/3 • นัดหมายเวลา'
                      : !receiveStepDone && manageTarget.issue_type !== 'LOST'
                      ? 'ขั้นที่ 2/3 • รับของเข้าตรวจ'
                      : 'ขั้นที่ 3/3 • ตรวจสอบสภาพ'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  ผู้แจ้ง: {manageTarget.user_name} ({manageTarget.user_student_id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageTarget(null)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManage} className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* สรุปอาการ + ความต้องการ + สต็อกคลัง */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div>
                  <span className="font-bold text-slate-500">อาการที่ผู้ใช้งานแจ้ง:</span>
                  <p className="text-slate-900 font-semibold mt-0.5">{manageTarget.description || '-'}</p>
                </div>
                <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between flex-wrap gap-2">
                  {renderRequestActionBadge(manageTarget.request_action, manageTarget.replacement_delivered)}
                  {manageTarget.request_action === 'REPLACE_NEW' && (
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black border ${
                        manageTarget.replacement_delivered
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : Number(manageTarget.equipment_available ?? 0) >= manageTarget.quantity
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {manageTarget.replacement_delivered
                        ? 'ส่งมอบชิ้นใหม่ทดแทนแล้ว'
                        : Number(manageTarget.equipment_available ?? 0) >= manageTarget.quantity
                        ? `มีของในคลัง (คงเหลือ ${manageTarget.equipment_available ?? 0} ${manageTarget.equipment_unit || 'ชิ้น'})`
                        : `ของในคลังไม่พอ (คงเหลือ ${manageTarget.equipment_available ?? 0}, ต้องการ ${manageTarget.quantity})`}
                    </span>
                  )}
                </div>
              </div>

              {manageTarget.status === 'OPEN' ? (
                /* ขั้นที่ 1: นัดหมายวัน-เวลา */
                <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="font-black text-sky-900 flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4 text-sky-600" />
                      <span>
                        {manageTarget.request_action === 'REPLACE_NEW'
                          ? 'เวลานัดรับของใหม่ทดแทน & คืนของชำรุด'
                          : 'เวลานัดนำอุปกรณ์ชำรุดมาคืน (ไม่รับชิ้นใหม่)'}
                      </span>
                    </span>
                    {renderScheduleStatusBadge(
                      manageTarget.schedule_status,
                      manageTarget.proposed_appointment_date || manageTarget.appointment_date,
                      manageTarget.request_action
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-sky-100 text-[11px] text-slate-700 space-y-1">
                    <p>
                      เวลานัดที่ผู้ใช้งานระบุ:{' '}
                      <span className="font-black text-slate-900">
                        {manageTarget.appointment_date || 'ยังไม่ได้ระบุเวลานัด'}
                      </span>
                    </p>
                    {manageTarget.proposed_appointment_date && (
                      <p className="font-bold text-amber-700">
                        เวลาที่เสนอใหม่: {manageTarget.proposed_appointment_date}
                      </p>
                    )}
                    {manageTarget.schedule_note && (
                      <p className="text-slate-600">หมายเหตุ: {manageTarget.schedule_note}</p>
                    )}
                  </div>

                  {manageTarget.schedule_status === 'ADMIN_PROPOSED' && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        รอผู้ใช้งานยืนยันเวลานัดใหม่ที่เสนอไป (ต้องรอผู้ใช้งานกดยืนยันเท่านั้น จึงจะดำเนินการต่อได้)
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 flex-wrap">
                    {manageTarget.schedule_status !== 'ADMIN_PROPOSED' && (
                      <button
                        type="button"
                        disabled={savingSchedule}
                        onClick={() => handleAdminSchedule('CONFIRM_APPOINTMENT')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-sm shadow-emerald-500/20 cursor-pointer"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>
                          {savingSchedule ? 'กำลังยืนยัน...' : 'ยืนยันเวลานัด & เข้าสู่กำลังดำเนินการ'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowProposeSchedule((prev) => !prev)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-sky-700 border border-sky-300 font-black text-[11px] cursor-pointer"
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      <span>{showProposeSchedule ? 'ปิดฟอร์มเปลี่ยนเวลา' : 'ขอเปลี่ยนเวลานัด'}</span>
                    </button>
                  </div>

                  {showProposeSchedule && (
                    <div className="p-3 rounded-xl bg-white border border-sky-200 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          value={proposeDate}
                          onChange={(e) => setProposeDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-800"
                        />
                        <input
                          type="time"
                          value={proposeTime}
                          onChange={(e) => setProposeTime(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-800"
                        />
                      </div>
                      <input
                        type="text"
                        value={proposeNote}
                        onChange={(e) => setProposeNote(e.target.value)}
                        placeholder="หมายเหตุถึงผู้ใช้งาน (ไม่บังคับ)..."
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={savingSchedule}
                          onClick={() => handleAdminSchedule('PROPOSE_APPOINTMENT')}
                          className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-black text-[11px] cursor-pointer"
                        >
                          {savingSchedule ? 'กำลังส่ง...' : 'ส่งเวลานัดใหม่ให้ผู้ใช้งานยืนยัน'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : !receiveStepDone && manageTarget.issue_type !== 'LOST' ? (
                /* ขั้นที่ 2: หน้าต่างยืนยันรับอุปกรณ์เข้าตรวจสอบ */
                <div className="space-y-4">
                  {manageTarget.appointment_date && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between flex-wrap gap-2">
                      <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5 text-emerald-600" />
                        <span>
                          {manageTarget.request_action === 'REPLACE_NEW'
                            ? 'เวลานัดรับของใหม่:'
                            : 'เวลานัดคืนของชำรุด:'}{' '}
                          {manageTarget.appointment_date}
                        </span>
                      </span>
                      {renderScheduleStatusBadge(
                        manageTarget.schedule_status,
                        manageTarget.appointment_date,
                        manageTarget.request_action
                      )}
                    </div>
                  )}

                  <DamageProgressStepper status={manageTarget.status} />

                  <div
                    className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                      receivedQty === 0
                        ? 'bg-rose-50/70 border-rose-300'
                        : receivedQty < manageTarget.quantity
                        ? 'bg-amber-50/70 border-amber-300'
                        : 'bg-emerald-50/70 border-emerald-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <QrCode
                          className={`w-4 h-4 ${
                            receivedQty === 0
                              ? 'text-rose-600'
                              : receivedQty < manageTarget.quantity
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        />
                        <span className="font-black text-slate-900">
                          ยืนยันรับอุปกรณ์เข้าตรวจสอบ (เช็กความครบถ้วน)
                        </span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${
                          receivedQty === 0
                            ? 'bg-rose-100 text-rose-700 border-rose-300'
                            : receivedQty < manageTarget.quantity
                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                            : 'bg-emerald-100 text-emerald-700 border-emerald-300'
                        }`}
                      >
                        {receivedQty === 0
                          ? `ยังไม่เช็กของ (0 / ${manageTarget.quantity})`
                          : receivedQty < manageTarget.quantity
                          ? `ยังไม่ครบ (${receivedQty} / ${manageTarget.quantity})`
                          : `เช็กครบแล้ว (${receivedQty} / ${manageTarget.quantity})`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap bg-white p-3 rounded-xl border border-slate-200/80">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReceivedQty((q) => Math.max(0, q - 1))}
                          className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={manageTarget.quantity}
                          value={receivedQty}
                          onChange={(e) => {
                            const v = parseInt(e.target.value, 10);
                            setReceivedQty(
                              Number.isNaN(v) ? 0 : Math.max(0, Math.min(manageTarget.quantity, v))
                            );
                          }}
                          className="w-14 text-center py-1 bg-slate-50 border border-slate-300 rounded-lg font-black text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => setReceivedQty((q) => Math.min(manageTarget.quantity, q + 1))}
                          className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[11px] font-bold text-slate-500 ml-1">
                          / {manageTarget.quantity} {manageTarget.equipment_unit || 'ชิ้น'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setReceivedQty(manageTarget.quantity);
                            setCheckScanFeedback(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] cursor-pointer"
                        >
                          เช็กครบ ({manageTarget.quantity})
                        </button>
                        {receivedQty > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setReceivedQty(0);
                              setCheckScanFeedback(null);
                            }}
                            title="รีเซ็ตจำนวน"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={checkCodeInput}
                        onChange={(e) => setCheckCodeInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCheckScan();
                          }
                        }}
                        placeholder={`สแกนหรือพิมพ์รหัสอุปกรณ์ (${manageTarget.equipment_code || 'QR'})...`}
                        className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={handleCheckScan}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-[11px] cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>เช็ก QR</span>
                      </button>
                    </div>

                    {checkScanFeedback && (
                      <p
                        className={`text-[11px] font-bold ${
                          checkScanFeedback.type === 'error' ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {checkScanFeedback.text}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                /* ขั้นที่ 3: หน้าต่างตรวจสอบว่าชำรุดจริงหรือไม่ & ปิดงาน */
                <div className="space-y-4">
                  <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between flex-wrap gap-2">
                    <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>
                        {manageTarget.issue_type === 'LOST'
                          ? 'กรณีแจ้งสูญหาย (ไม่ต้องเช็กของรับเข้า)'
                          : `รับอุปกรณ์เข้าตรวจสอบครบแล้ว (${receivedQty} / ${manageTarget.quantity} ${
                              manageTarget.equipment_unit || 'ชิ้น'
                            })`}
                      </span>
                    </span>
                    {manageTarget.issue_type !== 'LOST' && (
                      <button
                        type="button"
                        onClick={() => setReceiveStepDone(false)}
                        className="text-[11px] font-black text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                      >
                        ← แก้ไขจำนวนรับเข้า
                      </button>
                    )}
                  </div>

                  <DamageProgressStepper status={manageTarget.status} />

                  {manageTarget.quantity > 1 ? (
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-black text-slate-700">
                          สรุปผลการตรวจสอบ (แจ้งมาทั้งหมด {manageTarget.quantity} {manageTarget.equipment_unit || 'ชิ้น'}):
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDamagedQty(manageTarget.quantity)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black border cursor-pointer ${
                              damagedQty === manageTarget.quantity
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            ชำรุดทั้งหมด ({manageTarget.quantity})
                          </button>
                          <button
                            type="button"
                            onClick={() => setDamagedQty(0)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black border cursor-pointer ${
                              damagedQty === 0
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            ใช้งานได้ปกติทั้งหมด
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-rose-700 mb-1">
                            ชำรุดจริง ({manageTarget.equipment_unit || 'ชิ้น'})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={manageTarget.quantity}
                            value={damagedQty}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              const clamped = Number.isNaN(val)
                                ? 0
                                : Math.max(0, Math.min(manageTarget.quantity, val));
                              setDamagedQty(clamped);
                            }}
                            className="w-full px-3 py-2 bg-white border border-rose-300 rounded-xl font-black text-rose-700"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-emerald-700 mb-1">
                            ใช้งานได้ปกติ ({manageTarget.equipment_unit || 'ชิ้น'})
                          </label>
                          <input
                            type="number"
                            readOnly
                            value={Math.max(0, manageTarget.quantity - damagedQty)}
                            className="w-full px-3 py-2 bg-emerald-50/70 border border-emerald-200 rounded-xl font-black text-emerald-700"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">สรุปผลการตรวจสอบ:</label>
                      <select
                        value={resolutionType}
                        onChange={(e) => setResolutionType(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800"
                      >
                        <option value="DAMAGED_CONFIRMED">ชำรุดจริง</option>
                        <option value="FIXED_RESTORED">ใช้งานได้ปกติ</option>
                      </select>
                    </div>
                  )}

                  {(() => {
                    const effectiveDamaged =
                      manageTarget.quantity > 1
                        ? Math.max(0, Math.min(manageTarget.quantity, damagedQty))
                        : resolutionType === 'DAMAGED_CONFIRMED'
                        ? 1
                        : 0;
                    const effectiveNormal = Math.max(0, manageTarget.quantity - effectiveDamaged);
                    const unit = manageTarget.equipment_unit || 'ชิ้น';

                    if (effectiveDamaged === 0) {
                      return (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                          ใช้งานได้ปกติทั้งหมด ({effectiveNormal} {unit}) —
                          {manageTarget.request_action === 'REPLACE_NEW'
                            ? ' ไม่ต้องเปลี่ยนชิ้นใหม่และไม่ตัดสต็อกคลัง'
                            : ` คืนเข้าคลังพร้อมใช้งาน${
                                manageTarget.request_id && !manageTarget.borrow_deducted
                                  ? ` และตัดออกจากใบยืม ${manageTarget.request_no} อัตโนมัติ`
                                  : ''
                              }`}
                        </div>
                      );
                    }

                    if (manageTarget.request_action === 'REPLACE_NEW') {
                      const avail = Number(manageTarget.equipment_available ?? 0);
                      const hasStock = manageTarget.replacement_delivered || avail >= effectiveDamaged;
                      return (
                        <div
                          className={`p-3 rounded-xl border text-[11px] font-bold ${
                            hasStock
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                              : 'bg-rose-50 border-rose-200 text-rose-700'
                          }`}
                        >
                          {manageTarget.replacement_delivered
                            ? 'ส่งมอบชิ้นใหม่ทดแทนและตัดสต็อกคลังเรียบร้อยแล้ว'
                            : hasStock
                            ? `ชำรุดจริง ${effectiveDamaged} ${unit}${
                                effectiveNormal > 0 ? ` / ปกติ ${effectiveNormal} ${unit}` : ''
                              } — เมื่อบันทึก ระบบจะส่งมอบชิ้นใหม่ทดแทนเฉพาะ ${effectiveDamaged} ${unit} และตัดสต็อกคลังอัตโนมัติ (คลังคงเหลือ ${avail} ${unit})`
                            : `ของในคลังไม่พอสำหรับส่งมอบชิ้นใหม่ ${effectiveDamaged} ${unit} (คลังคงเหลือ ${avail} ${unit})`}
                        </div>
                      );
                    }

                    return (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
                        ผู้ใช้งานไม่ขอรับชิ้นใหม่ — ชำรุดจริง {effectiveDamaged} {unit}
                        {effectiveNormal > 0 ? ` / ใช้งานได้ปกติ ${effectiveNormal} ${unit} (บวกกลับเข้าคลัง)` : ''}
                        {manageTarget.request_id && !manageTarget.borrow_deducted
                          ? ` • ระบบจะตัดทั้งหมด ${manageTarget.quantity} ${unit} ออกจากใบยืม ${manageTarget.request_no} อัตโนมัติ`
                          : ''}
                      </div>
                    );
                  })()}

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      ข้อความตอบกลับผู้ใช้งาน / บันทึกผลการตรวจสอบ:
                    </label>
                    <textarea
                      rows={3}
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="แจ้งผลการตรวจสอบว่าเสียหายจริงหรือไม่ หรือคำแนะนำกลับไปยังผู้ใช้งาน..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white resize-none"
                    />
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setManageTarget(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  {manageTarget.status === 'OPEN' ? 'ปิด' : 'ยกเลิก'}
                </button>
                {manageTarget.status !== 'OPEN' && !receiveStepDone && manageTarget.issue_type !== 'LOST' && (
                  <>
                    {receivedQty < manageTarget.quantity && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSaveReceiveStep(false)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black shadow-sm shadow-blue-500/20 cursor-pointer"
                      >
                        <Clock className="w-4 h-4" />
                        <span>{saving ? 'กำลังบันทึก...' : 'บันทึกยอดรับบางส่วน'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveReceiveStep(true)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-black shadow-md shadow-emerald-500/20 cursor-pointer"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>
                        {saving
                          ? 'กำลังบันทึก...'
                          : receivedQty < manageTarget.quantity
                          ? 'ยืนยันรับอุปกรณ์ (ไม่ครบ) →'
                          : 'ยืนยันรับอุปกรณ์ครบแล้ว →'}
                      </span>
                    </button>
                  </>
                )}
                {manageTarget.status !== 'OPEN' && (receiveStepDone || manageTarget.issue_type === 'LOST') && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => submitManage('INVESTIGATING')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black shadow-sm shadow-blue-500/20 cursor-pointer"
                    >
                      <Clock className="w-4 h-4" />
                      <span>{saving ? 'กำลังบันทึก...' : 'บันทึกไว้ในขั้นกำลังตรวจสอบ'}</span>
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md shadow-emerald-500/20 cursor-pointer"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>{saving ? 'กำลังบันทึก...' : 'ยืนยันผลการตรวจสอบ & ปิดงาน'}</span>
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP ยืนยันเมื่อรับอุปกรณ์เข้าตรวจสอบไม่ครบจำนวน */}
      {isPartialConfirmOpen && manageTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-amber-200 shadow-2xl w-full max-w-md overflow-hidden my-auto">
            <div className="h-2 bg-gradient-to-r from-amber-500 to-rose-500" />
            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">ต้องการกดยืนยันใช่ไหม?</h3>
                  <p className="text-xs text-slate-500">
                    จำนวนอุปกรณ์ที่นำมาตรวจสอบยังไม่ครบตามที่แจ้งไว้
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex justify-between">
                  <span className="font-bold text-slate-500">จำนวนที่แจ้งไว้ทั้งหมด:</span>
                  <span className="font-black text-slate-900">
                    {manageTarget.quantity} {manageTarget.equipment_unit || 'ชิ้น'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-emerald-700">จำนวนที่เช็กรับเข้าตรวจจริง:</span>
                  <span className="font-black text-emerald-700">
                    {receivedQty} {manageTarget.equipment_unit || 'ชิ้น'}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-200">
                  <span className="font-bold text-rose-700">ส่วนที่ไม่ได้นำมา / ขาดหาย:</span>
                  <span className="font-black text-rose-700">
                    {manageTarget.quantity - receivedQty} {manageTarget.equipment_unit || 'ชิ้น'}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
                {receivedQty === 0
                  ? `หากยืนยัน ระบบจะตีกลับอุปกรณ์ทั้งหมด ${manageTarget.quantity} ${
                      manageTarget.equipment_unit || 'ชิ้น'
                    } เข้ารายการยืมตามเดิม`
                  : `หากยืนยัน ระบบจะตรวจรับเฉพาะ ${receivedQty} ${
                      manageTarget.equipment_unit || 'ชิ้น'
                    } และตีกลับส่วนที่ขาดอีก ${manageTarget.quantity - receivedQty} ${
                      manageTarget.equipment_unit || 'ชิ้น'
                    } เข้ารายการยืมตามเดิม`}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsPartialConfirmOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveReceiveStep(true, true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black shadow-sm cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>{saving ? 'กำลังยืนยัน...' : 'ยืนยันดำเนินการต่อ'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: ดูรายละเอียดเคส */}
      {detailTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden my-auto">
            <div className="h-2 bg-gradient-to-r from-rose-600 to-orange-500 shrink-0" />
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-black text-slate-900">{detailTarget.equipment_name}</h3>
                  {renderDamageStatusBadge(detailTarget.status)}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  ผู้แจ้ง: {detailTarget.user_name} ({detailTarget.user_student_id})
                </p>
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
              <DamageProgressStepper status={detailTarget.status} />

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex justify-between">
                  <span className="font-bold text-slate-500">ประเภทปัญหา:</span>
                  <div className="flex items-center gap-1.5">
                    {renderIssueTypeBadge(detailTarget.issue_type)}
                  </div>
                </div>
                <div className="flex justify-between items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-500">ความต้องการ:</span>
                  {renderRequestActionBadge(detailTarget.request_action, detailTarget.replacement_delivered)}
                </div>
                {(detailTarget.appointment_date || detailTarget.proposed_appointment_date) && (
                  <div className="flex justify-between items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-500">การนัดหมาย:</span>
                    {renderScheduleStatusBadge(
                      detailTarget.schedule_status,
                      detailTarget.proposed_appointment_date || detailTarget.appointment_date,
                      detailTarget.request_action
                    )}
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="font-bold text-slate-500">จำนวน:</span>
                  <span className="font-black text-slate-900">
                    {detailTarget.quantity} {detailTarget.equipment_unit || 'ชิ้น'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500 block mb-1">อาการที่แจ้ง:</span>
                  <p className="p-3 rounded-xl bg-white border border-slate-200 text-slate-800">
                    {detailTarget.description || '-'}
                  </p>
                </div>
                {detailTarget.image_url && (
                  <div>
                    <span className="font-bold text-slate-500 block mb-1">รูปภาพประกอบ:</span>
                    <img
                      src={detailTarget.image_url}
                      alt="Damage evidence"
                      className="max-h-56 rounded-xl border border-slate-200 object-contain bg-white"
                    />
                  </div>
                )}
              </div>

              {(detailTarget.admin_note || detailTarget.status === 'RESOLVED') && (
                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-1.5">
                  <span className="font-black text-blue-900 block">การดำเนินการ / บันทึกเจ้าหน้าที่:</span>
                  {detailTarget.status === 'RESOLVED' && (
                    <p className="font-bold text-emerald-700">
                      สรุปผล:{' '}
                      {getResolutionLabel(
                        detailTarget.resolution_type,
                        detailTarget.damaged_confirmed_qty,
                        detailTarget.normal_confirmed_qty
                      )}
                    </p>
                  )}
                  {detailTarget.admin_note && <p className="text-blue-900">{detailTarget.admin_note}</p>}
                </div>
              )}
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

      {/* MODAL 3: ยืนยันลบประวัติ */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden my-auto">
            <div className="h-2 bg-rose-600" />
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">ยืนยันลบประวัติแจ้งชำรุด</h3>
                  <p className="text-xs text-slate-500">{deleteTarget.equipment_name}</p>
                </div>
              </div>
              <p className="text-xs text-slate-600">
                ต้องการลบรายการแจ้งชำรุดที่ปิดเคสแล้วนี้ออกจากประวัติใช่หรือไม่?
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
                >
                  {saving ? 'กำลังลบ...' : 'ยืนยันลบ'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
