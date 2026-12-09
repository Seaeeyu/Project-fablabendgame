'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle, PlusCircle, Search, RefreshCw, Eye, Trash2, X,
  CheckCircle2, AlertCircle, Package, Camera, Clock,
  Send, Check, ArrowLeft, ChevronRight, Calendar, CalendarClock, FileText
} from 'lucide-react';
import { EquipmentData } from './EquipmentModal';
import { BorrowRequestRecord, BorrowRequestItemDetail } from './EquipmentReservationView';
import {
  DamageReportRecord,
  DamageProgressStepper,
  renderDamageStatusBadge,
  renderIssueTypeBadge,
  renderRequestActionBadge,
  renderScheduleStatusBadge,
  getResolutionLabel,
} from './DamageReportShared';

interface UserDamageReportViewProps {
  currentUser?: any;
}

type StatusFilter = 'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export default function UserDamageReportView({ currentUser }: UserDamageReportViewProps) {
  const [reports, setReports] = useState<DamageReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  type BorrowedEquipmentItem = {
    request_id: number;
    request_no: string;
    request_title: string;
    equipment_id: number;
    code: string;
    name: string;
    quantity: number;
    unit: string;
    image_url?: string;
  };

  type BorrowedRequestGroup = {
    id: number;
    request_no: string;
    title: string;
    borrow_date: string;
    return_date: string;
    totalQty: number;
    items: BorrowedEquipmentItem[];
  };

  const [borrowedRequests, setBorrowedRequests] = useState<BorrowedRequestGroup[]>([]);
  const [labEquipment, setLabEquipment] = useState<EquipmentData[]>([]);

  // Modal แจ้งอุปกรณ์ชำรุดใหม่
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [sourceTab, setSourceTab] = useState<'BORROWED' | 'LAB'>('BORROWED');
  const [equipSearch, setEquipSearch] = useState('');
  const [selectedBorrowRequest, setSelectedBorrowRequest] = useState<BorrowedRequestGroup | null>(null);
  const [selectedBorrowItem, setSelectedBorrowItem] = useState<BorrowedEquipmentItem | null>(null);
  const [selectedLabItem, setSelectedLabItem] = useState<EquipmentData | null>(null);
  const [issueType, setIssueType] = useState<'DAMAGED' | 'MALFUNCTION' | 'LOST'>('DAMAGED');
  const [quantity, setQuantity] = useState(1);
  const [requestAction, setRequestAction] = useState<'RETURN_ONLY' | 'REPLACE_NEW'>('RETURN_ONLY');
  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('10:00');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal ดูรายละเอียด, ตอบรับเวลานัด & ยืนยันลบ
  const [detailTarget, setDetailTarget] = useState<DamageReportRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DamageReportRecord | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<DamageReportRecord | null>(null);
  const [proposeDate, setProposeDate] = useState('');
  const [proposeTime, setProposeTime] = useState('10:00');
  const [proposeNote, setProposeNote] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);

  const fetchReports = async (showAnim = false) => {
    try {
      if (showAnim) setRefreshing(true);
      else setLoading(true);

      const searchParam = search.trim() ? `&search=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/damage-reports?t=${Date.now()}${searchParam}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (data.reports) {
        const mine = currentUser
          ? (data.reports as DamageReportRecord[]).filter(
              (r) =>
                Number(r.user_id) === Number(currentUser.id) ||
                (currentUser.student_id && r.user_student_id === currentUser.student_id)
            )
          : (data.reports as DamageReportRecord[]);
        setReports(mine);
      }
    } catch (err) {
      console.error('Failed to load damage reports:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchSelectableEquipment = async () => {
    try {
      const [borrowRes, equipRes] = await Promise.all([
        fetch(`/api/borrow?t=${Date.now()}`, { cache: 'no-store' }),
        fetch(`/api/equipment?limit=200&t=${Date.now()}`, { cache: 'no-store' }),
      ]);
      const borrowData = await borrowRes.json();
      const equipData = await equipRes.json();

      if (equipData.items) {
        setLabEquipment(equipData.items);
      }

      if (borrowData.requests) {
        const myBorrowed = (borrowData.requests as BorrowRequestRecord[]).filter(
          (r) =>
            r.status === 'BORROWED' &&
            (!currentUser ||
              Number(r.user_id) === Number(currentUser.id) ||
              (currentUser.student_id && r.user_student_id === currentUser.student_id))
        );

        const groupedRequests: BorrowedRequestGroup[] = [];
        for (const req of myBorrowed) {
          let parsed: BorrowRequestItemDetail[] = [];
          if (req.items_json) {
            try {
              const p = JSON.parse(req.items_json);
              if (Array.isArray(p)) parsed = p;
            } catch {}
          }
          if (parsed.length === 0) {
            parsed = [
              {
                equipment_id: req.equipment_id,
                code: req.equipment_code,
                name: req.equipment_name,
                quantity: req.quantity || 1,
                unit: 'ชิ้น',
              },
            ];
          }
          const mappedItems: BorrowedEquipmentItem[] = parsed.map((it) => ({
            request_id: req.id,
            request_no: req.request_no,
            request_title: req.title || req.equipment_name,
            equipment_id: it.equipment_id,
            code: it.code || '',
            name: it.name,
            quantity: it.quantity || 1,
            unit: it.unit || 'ชิ้น',
            image_url: it.image_url,
          }));
          groupedRequests.push({
            id: req.id,
            request_no: req.request_no,
            title: req.title || req.equipment_name,
            borrow_date: req.borrow_date || '',
            return_date: req.return_date || '',
            totalQty: mappedItems.reduce((sum, it) => sum + (it.quantity || 1), 0),
            items: mappedItems,
          });
        }
        setBorrowedRequests(groupedRequests);
      }
    } catch (err) {
      console.error('Failed to fetch selectable equipment:', err);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchReports();
    }, 200);
    return () => clearTimeout(timer);
  }, [search, currentUser]);

  const openCreateModal = () => {
    fetchSelectableEquipment();
    setSourceTab(borrowedRequests.length > 0 ? 'BORROWED' : 'LAB');
    setEquipSearch('');
    setSelectedBorrowRequest(null);
    setSelectedBorrowItem(null);
    setSelectedLabItem(null);
    setIssueType('DAMAGED');
    setQuantity(1);
    setRequestAction('RETURN_ONLY');
    setAppointmentDate('');
    setAppointmentTime('10:00');
    setDescription('');
    setImageUrl(null);
    setFormError(null);
    setIsCreateOpen(true);
  };

  useEffect(() => {
    if (isCreateOpen && borrowedRequests.length > 0 && !selectedLabItem) {
      setSourceTab('BORROWED');
    }
  }, [borrowedRequests.length]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('กรุณาเลือกไฟล์รูปภาพเท่านั้น');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 800;
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxDim) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else if (h >= w && h > maxDim) {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);
        setImageUrl(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(ev.target?.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const selectedEquipmentId =
    sourceTab === 'BORROWED' ? selectedBorrowItem?.equipment_id : selectedLabItem?.id;
  const matchedLabEquipment = selectedEquipmentId
    ? labEquipment.find((eq) => Number(eq.id) === Number(selectedEquipmentId)) || selectedLabItem
    : null;
  const selectedStockInfo = matchedLabEquipment
    ? {
        available: Number(matchedLabEquipment.available ?? 0),
        total: Number(matchedLabEquipment.quantity ?? 0),
        unit: matchedLabEquipment.unit || 'ชิ้น',
        enough: Number(matchedLabEquipment.available ?? 0) >= quantity,
      }
    : null;

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const target = sourceTab === 'BORROWED' ? selectedBorrowItem : selectedLabItem;
    if (!target) {
      setFormError('กรุณาเลือกอุปกรณ์ที่ต้องการแจ้งปัญหา');
      return;
    }
    if (requestAction === 'REPLACE_NEW' && selectedStockInfo && !selectedStockInfo.enough) {
      setFormError(
        `อุปกรณ์ในคลังมีไม่เพียงพอสำหรับเปลี่ยนทดแทน (คงเหลือ ${selectedStockInfo.available} ${selectedStockInfo.unit}, ต้องการ ${quantity}) กรุณาเลือก "คืนอุปกรณ์ชำรุดอย่างเดียว"`
      );
      return;
    }
    if (!description.trim()) {
      setFormError('กรุณาระบุอาการชำรุดหรือปัญหาที่พบ');
      return;
    }

    const formattedAppt = appointmentDate
      ? appointmentTime
        ? `${appointmentDate} ${appointmentTime}`
        : appointmentDate
      : null;

    setSubmitting(true);
    try {
      const payload =
        sourceTab === 'BORROWED'
          ? {
              request_id: selectedBorrowItem!.request_id,
              request_no: selectedBorrowItem!.request_no,
              equipment_id: selectedBorrowItem!.equipment_id,
              equipment_code: selectedBorrowItem!.code,
              equipment_name: selectedBorrowItem!.name,
              issue_type: issueType,
              quantity,
              severity: 'MEDIUM',
              request_action: requestAction,
              appointment_date: formattedAppt,
              description: description.trim(),
              image_url: imageUrl,
            }
          : {
              equipment_id: selectedLabItem!.id,
              equipment_code: selectedLabItem!.code,
              equipment_name: selectedLabItem!.name,
              issue_type: issueType,
              quantity,
              severity: 'MEDIUM',
              request_action: requestAction,
              appointment_date: formattedAppt,
              description: description.trim(),
              image_url: imageUrl,
            };

      const res = await fetch('/api/damage-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถส่งรายงานได้');

      setNotification({
        type: 'success',
        message: data.message || 'ส่งรายงานแจ้งอุปกรณ์ชำรุดเรียบร้อยแล้ว',
      });
      setIsCreateOpen(false);
      fetchReports(true);
      setTimeout(() => setNotification(null), 5000);
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openScheduleModal = (rep: DamageReportRecord) => {
    const baseDate = (rep.proposed_appointment_date || rep.appointment_date || '').split(' ')[0] || '';
    const baseTime = (rep.proposed_appointment_date || rep.appointment_date || '').split(' ')[1] || '10:00';
    setProposeDate(baseDate);
    setProposeTime(baseTime);
    setProposeNote('');
    setScheduleTarget(rep);
  };

  const handleScheduleResponse = async (action: 'CONFIRM_APPOINTMENT' | 'PROPOSE_APPOINTMENT') => {
    if (!scheduleTarget) return;
    if (action === 'PROPOSE_APPOINTMENT' && !proposeDate) {
      setNotification({ type: 'error', message: 'กรุณาเลือกวันที่นัดหมายที่ต้องการเสนอใหม่' });
      return;
    }

    setSavingSchedule(true);
    try {
      const res = await fetch('/api/damage-reports', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: scheduleTarget.id,
          action,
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
      setScheduleTarget(null);
      if (detailTarget?.id === scheduleTarget.id && data.report) {
        setDetailTarget({ ...detailTarget, ...data.report });
      }
      fetchReports(true);
      setTimeout(() => setNotification(null), 5000);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/damage-reports?id=${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถยกเลิกคำแจ้งได้');

      setNotification({ type: 'success', message: 'ยกเลิกรายการแจ้งอุปกรณ์ชำรุดเรียบร้อยแล้ว' });
      setDeleteTarget(null);
      fetchReports(true);
      setTimeout(() => setNotification(null), 5000);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const totalCount = reports.length;
  const openCount = reports.filter((r) => r.status === 'OPEN').length;
  const inProgressCount = reports.filter(
    (r) => r.status === 'INVESTIGATING' || r.status === 'REPAIRING'
  ).length;
  const resolvedCount = reports.filter((r) => r.status === 'RESOLVED').length;

  const displayedReports = reports.filter((r) => {
    if (statusFilter === 'OPEN') return r.status === 'OPEN';
    if (statusFilter === 'IN_PROGRESS')
      return r.status === 'INVESTIGATING' || r.status === 'REPAIRING';
    if (statusFilter === 'RESOLVED') return r.status === 'RESOLVED';
    return true;
  });

  const filteredBorrowRequests = borrowedRequests.filter((req) => {
    if (!equipSearch.trim()) return true;
    const q = equipSearch.toLowerCase();
    return (
      req.title.toLowerCase().includes(q) ||
      req.request_no.toLowerCase().includes(q) ||
      req.items.some((it) => it.name.toLowerCase().includes(q) || it.code.toLowerCase().includes(q))
    );
  });

  const filteredSelectedRequestItems = (selectedBorrowRequest?.items || []).filter((it) => {
    if (!equipSearch.trim()) return true;
    const q = equipSearch.toLowerCase();
    return it.name.toLowerCase().includes(q) || it.code.toLowerCase().includes(q);
  });

  const filteredLabItems = labEquipment.filter((it) => {
    if (!equipSearch.trim()) return true;
    const q = equipSearch.toLowerCase();
    return (
      it.name.toLowerCase().includes(q) ||
      it.code.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q)
    );
  });

  const filterPills: Array<{ key: StatusFilter; label: string; count: number; dot?: string }> = [
    { key: 'ALL', label: 'ทั้งหมด', count: totalCount },
    { key: 'OPEN', label: 'รอนัดหมาย', count: openCount, dot: 'bg-amber-500' },
    { key: 'IN_PROGRESS', label: 'กำลังตรวจสอบ', count: inProgressCount, dot: 'bg-blue-500' },
    { key: 'RESOLVED', label: 'ปิดงานแล้ว', count: resolvedCount, dot: 'bg-emerald-500' },
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* 1. Hero Header */}
      <div className="relative overflow-hidden bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs">
        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-rose-500/10 blur-2xl pointer-events-none" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-600 to-orange-500 text-white flex items-center justify-center shadow-md shadow-rose-500/25 shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                แจ้งอุปกรณ์ชำรุด / สูญหาย
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                แจ้งปัญหา นัดหมายส่งคืนหรือรับชิ้นใหม่ทดแทน และติดตามผลการตรวจสอบได้แบบเรียลไทม์
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600 text-white text-xs sm:text-sm font-black shadow-md shadow-rose-500/25 transition-all hover:scale-[1.01] cursor-pointer shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>แจ้งอุปกรณ์ชำรุด / สูญหาย</span>
          </button>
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
              placeholder="ค้นหาชื่ออุปกรณ์, รหัส, เลขใบยืม..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:bg-white focus:border-rose-400"
            />
          </div>
          <button
            type="button"
            onClick={() => fetchReports(true)}
            title="รีเฟรชข้อมูล"
            className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-rose-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* 3. Report Cards List */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-400 text-xs font-medium">
            <div className="w-8 h-8 border-2 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            กำลังโหลดรายการแจ้งชำรุด...
          </div>
        ) : displayedReports.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs font-medium space-y-2">
            <Package className="w-11 h-11 text-slate-300 mx-auto" />
            <p className="font-bold text-slate-500">ยังไม่มีรายการแจ้งอุปกรณ์ชำรุดในหมวดนี้</p>
            <p className="text-[11px] text-slate-400">
              กดปุ่ม &quot;แจ้งอุปกรณ์ชำรุด / สูญหาย&quot; ด้านบนเพื่อสร้างคำร้องใหม่
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {displayedReports.map((rep) => (
              <div
                key={rep.id}
                onClick={() => setDetailTarget(rep)}
                className="p-4 sm:p-5 hover:bg-slate-50/80 transition-colors cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                {/* Left: Equipment + Meta */}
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
                      <h4 className="font-black text-slate-900 text-sm sm:text-base truncate">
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

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {renderIssueTypeBadge(rep.issue_type)}
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                        {rep.quantity} {rep.equipment_unit || 'ชิ้น'}
                      </span>
                      {renderRequestActionBadge(rep.request_action, rep.replacement_delivered)}
                      {renderScheduleStatusBadge(
                        rep.schedule_status,
                        rep.proposed_appointment_date || rep.appointment_date,
                        rep.request_action
                      )}
                      {rep.borrow_deducted === 1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          ตัดออกจากรายการคืนแล้ว
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-1">{rep.description || '-'}</p>
                    {rep.admin_note && (
                      <p className="text-[11px] text-blue-700 bg-blue-50 border border-blue-200/80 px-2.5 py-1 rounded-lg inline-block font-semibold">
                        เจ้าหน้าที่: {rep.admin_note}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Status & Actions */}
                <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  <div>{renderDamageStatusBadge(rep.status)}</div>

                  <div className="flex items-center gap-2">
                    {rep.schedule_status === 'ADMIN_PROPOSED' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openScheduleModal(rep);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black shadow-xs cursor-pointer"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>ยืนยันเวลานัด</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailTarget(rep);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>ติดตามผล</span>
                    </button>

                    {rep.status === 'OPEN' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(rep);
                        }}
                        title="ยกเลิกการแจ้ง"
                        className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL 1: ฟอร์มแจ้งอุปกรณ์ชำรุด (2-Column Spacious Layout) */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
            <div className="h-2 bg-gradient-to-r from-rose-600 to-orange-500 shrink-0" />

            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">แจ้งอุปกรณ์ชำรุด / สูญหาย</h3>
                  <p className="text-xs text-slate-500">
                    ฝั่งซ้าย: เลือกรายการอุปกรณ์ • ฝั่งขวา: ระบุอาการ ความต้องการ และวันนัดหมาย
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="p-6 overflow-y-auto space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* ฝั่งซ้าย: เลือกอุปกรณ์ */}
                <div className="lg:col-span-5 space-y-3 bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80">
                  <label className="block font-black text-slate-800 text-xs">
                    1. เลือกที่มาและอุปกรณ์ที่มีปัญหา
                  </label>

                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setSourceTab('BORROWED');
                        setSelectedLabItem(null);
                        setSelectedBorrowRequest(null);
                        setSelectedBorrowItem(null);
                        setEquipSearch('');
                      }}
                      className={`py-2 px-2 rounded-lg font-black text-[11px] transition-all cursor-pointer ${
                        sourceTab === 'BORROWED'
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      กำลังยืม ({borrowedRequests.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSourceTab('LAB');
                        setSelectedBorrowRequest(null);
                        setSelectedBorrowItem(null);
                        setEquipSearch('');
                      }}
                      className={`py-2 px-2 rounded-lg font-black text-[11px] transition-all cursor-pointer ${
                        sourceTab === 'LAB'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ในห้อง FabLab ({labEquipment.length})
                    </button>
                  </div>

                  {sourceTab === 'BORROWED' && selectedBorrowRequest && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBorrowRequest(null);
                          setSelectedBorrowItem(null);
                          setEquipSearch('');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-black text-indigo-700 hover:text-indigo-900 cursor-pointer shrink-0"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        กลับ
                      </button>
                      <div className="text-right min-w-0">
                        <p className="text-[11px] font-black text-slate-800 truncate">
                          {selectedBorrowRequest.title}
                        </p>
                        <p className="text-[10px] font-semibold text-indigo-600">
                          {selectedBorrowRequest.request_no}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={equipSearch}
                      onChange={(e) => setEquipSearch(e.target.value)}
                      placeholder={
                        sourceTab === 'BORROWED' && !selectedBorrowRequest
                          ? 'ค้นหาชื่อรายการยืม, เลขใบยืม...'
                          : 'ค้นหาชื่ออุปกรณ์ หรือรหัส...'
                      }
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                  </div>

                  <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
                    {sourceTab === 'BORROWED' ? (
                      !selectedBorrowRequest ? (
                        filteredBorrowRequests.length === 0 ? (
                          <p className="p-4 text-center text-slate-400 font-medium">
                            ไม่พบรายการยืมที่กำลังใช้งานอยู่
                          </p>
                        ) : (
                          filteredBorrowRequests.map((req) => (
                            <button
                              key={req.id}
                              type="button"
                              onClick={() => {
                                setSelectedBorrowRequest(req);
                                setSelectedBorrowItem(null);
                                setEquipSearch('');
                              }}
                              className="w-full p-3 flex items-center justify-between gap-2 text-left hover:bg-indigo-50/40 transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="font-extrabold text-slate-900 truncate">{req.title}</p>
                                <p className="text-[10px] text-slate-500 mt-0.5">
                                  {req.request_no} • {req.items.length} รายการ ({req.totalQty} ชิ้น)
                                </p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-indigo-600 shrink-0" />
                            </button>
                          ))
                        )
                      ) : filteredSelectedRequestItems.length === 0 ? (
                        <p className="p-4 text-center text-slate-400 font-medium">ไม่พบอุปกรณ์ในรายการนี้</p>
                      ) : (
                        filteredSelectedRequestItems.map((it, i) => {
                          const isSelected =
                            selectedBorrowItem?.request_id === it.request_id &&
                            selectedBorrowItem?.equipment_id === it.equipment_id;
                          return (
                            <button
                              key={`${it.request_id}-${it.equipment_id}-${i}`}
                              type="button"
                              onClick={() => {
                                setSelectedBorrowItem(it);
                                setQuantity(1);
                              }}
                              className={`w-full p-3 flex items-center justify-between text-left transition-colors cursor-pointer ${
                                isSelected ? 'bg-indigo-50' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div>
                                <p className="font-extrabold text-slate-900">{it.name}</p>
                                <p className="text-[10px] text-slate-500">
                                  รหัส: {it.code || '-'} • ยืมไว้ {it.quantity} {it.unit}
                                </p>
                              </div>
                              {isSelected && <Check className="w-4 h-4 text-indigo-600 stroke-[3]" />}
                            </button>
                          );
                        })
                      )
                    ) : filteredLabItems.length === 0 ? (
                      <p className="p-4 text-center text-slate-400 font-medium">ไม่พบอุปกรณ์ในระบบ</p>
                    ) : (
                      filteredLabItems.map((eq) => {
                        const isSelected = selectedLabItem?.id === eq.id;
                        return (
                          <button
                            key={eq.id}
                            type="button"
                            onClick={() => {
                              setSelectedLabItem(eq);
                              setQuantity(1);
                            }}
                            className={`w-full p-3 flex items-center justify-between text-left transition-colors cursor-pointer ${
                              isSelected ? 'bg-rose-50' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div>
                              <p className="font-extrabold text-slate-900">{eq.name}</p>
                              <p className="text-[10px] text-slate-500">
                                รหัส: {eq.code} • หมวด: {eq.category}
                              </p>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-rose-600 stroke-[3]" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* ฝั่งขวา: รายละเอียด + ความต้องการ + นัดหมาย */}
                <div className="lg:col-span-7 space-y-3.5">
                  <label className="block font-black text-slate-800 text-xs">
                    2. ระบุรายละเอียดปัญหาและเวลานัดหมาย
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">ประเภทปัญหา</label>
                      <select
                        value={issueType}
                        onChange={(e) => setIssueType(e.target.value as any)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800"
                      >
                        <option value="DAMAGED">ชำรุดเสียหาย</option>
                        <option value="MALFUNCTION">ทำงานผิดปกติ</option>
                        <option value="LOST">สูญหาย</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">จำนวนที่พบปัญหา</label>
                      <input
                        type="number"
                        min={1}
                        max={
                          sourceTab === 'BORROWED' && selectedBorrowItem
                            ? selectedBorrowItem.quantity
                            : sourceTab === 'LAB' && selectedLabItem
                            ? selectedLabItem.quantity
                            : 99
                        }
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800"
                      />
                    </div>
                  </div>

                  {/* ความต้องการ + ตรวจสต็อก + นัดเวลา */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div>
                      <label className="block font-black text-slate-700 mb-1">ความต้องการหลังแจ้งชำรุด</label>
                      <select
                        value={requestAction}
                        onChange={(e) => setRequestAction(e.target.value as 'RETURN_ONLY' | 'REPLACE_NEW')}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-bold text-slate-800"
                      >
                        <option value="RETURN_ONLY">คืนอุปกรณ์ชำรุดอย่างเดียว (ไม่รับชิ้นใหม่)</option>
                        <option value="REPLACE_NEW">คืนอุปกรณ์ชำรุด + ขอรับชิ้นใหม่ทดแทน</option>
                      </select>
                    </div>

                    {requestAction === 'REPLACE_NEW' && selectedStockInfo && (
                      <div
                        className={`p-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-2 ${
                          selectedStockInfo.enough
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-rose-50 border-rose-200 text-rose-700'
                        }`}
                      >
                        {selectedStockInfo.enough ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        )}
                        <span>
                          {selectedStockInfo.enough
                            ? `มีของในคลังพร้อมให้รับทดแทน (คงเหลือ ${selectedStockInfo.available} / ${selectedStockInfo.total} ${selectedStockInfo.unit})`
                            : `ของในคลังไม่พอสำหรับรับชิ้นใหม่ (คงเหลือ ${selectedStockInfo.available} ${selectedStockInfo.unit}, ต้องการ ${quantity} ${selectedStockInfo.unit})`}
                        </span>
                      </div>
                    )}

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {requestAction === 'REPLACE_NEW'
                          ? 'นัดวัน-เวลารับของใหม่ทดแทน (และคืนอุปกรณ์ชำรุด)'
                          : 'นัดวัน-เวลานำอุปกรณ์ชำรุดมาคืน (ไม่รับชิ้นใหม่)'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          value={appointmentDate}
                          onChange={(e) => setAppointmentDate(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-bold text-slate-800"
                        />
                        <input
                          type="time"
                          value={appointmentTime}
                          onChange={(e) => setAppointmentTime(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-bold text-slate-800"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      รายละเอียดอาการที่พบ <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="อธิบายอาการเสีย จุดที่ชำรุด หรือเหตุการณ์ที่เกิดขึ้น..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white resize-none"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold cursor-pointer"
                      >
                        <Camera className="w-4 h-4 text-slate-500" />
                        <span>{imageUrl ? 'เปลี่ยนรูปภาพ' : 'แนบรูปภาพ (ไม่บังคับ)'}</span>
                      </button>
                      {imageUrl && (
                        <div className="flex items-center gap-2">
                          <img src={imageUrl} alt="Preview" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                          <button
                            type="button"
                            onClick={() => setImageUrl(null)}
                            className="text-rose-600 font-bold hover:underline cursor-pointer"
                          >
                            ลบรูป
                          </button>
                        </div>
                      )}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black shadow-md shadow-rose-500/20 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'กำลังส่ง...' : 'ส่งรายงานแจ้งชำรุด'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ติดตามความคืบหน้า & ดูรายละเอียด */}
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
                  รหัส: {detailTarget.equipment_code || '-'}
                  {detailTarget.request_no ? ` • อ้างอิง ${detailTarget.request_no}` : ''}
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

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-500">ประเภทปัญหา &amp; จำนวน:</span>
                  <div className="flex items-center gap-1.5">
                    {renderIssueTypeBadge(detailTarget.issue_type)}
                    <span className="font-black text-slate-900">
                      {detailTarget.quantity} {detailTarget.equipment_unit || 'ชิ้น'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-500">ความต้องการ:</span>
                  {renderRequestActionBadge(detailTarget.request_action, detailTarget.replacement_delivered)}
                </div>

                {(detailTarget.appointment_date || detailTarget.proposed_appointment_date || detailTarget.status !== 'RESOLVED') && (
                  <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="font-bold text-slate-500">
                        {detailTarget.request_action === 'REPLACE_NEW'
                          ? 'เวลานัดรับของใหม่ทดแทน:'
                          : 'เวลานัดนำอุปกรณ์ชำรุดมาคืน:'}
                      </span>
                      {renderScheduleStatusBadge(
                        detailTarget.schedule_status,
                        detailTarget.proposed_appointment_date || detailTarget.appointment_date,
                        detailTarget.request_action
                      )}
                    </div>
                    {detailTarget.appointment_date && (
                      <p className="text-[11px] text-slate-600">
                        เวลานัดเดิม/ปัจจุบัน:{' '}
                        <span className="font-bold text-slate-900">{detailTarget.appointment_date}</span>
                      </p>
                    )}
                    {detailTarget.borrow_deducted === 1 && (
                      <p className="text-[11px] font-bold text-emerald-700">
                        ✓ ตัดอุปกรณ์นี้ออกจากรายการยืม-คืนเรียบร้อยแล้ว
                      </p>
                    )}
                    {detailTarget.proposed_appointment_date && (
                      <p className="text-[11px] font-bold text-amber-700">
                        เวลาที่เสนอใหม่: {detailTarget.proposed_appointment_date}
                      </p>
                    )}
                    {detailTarget.schedule_note && (
                      <p className="text-[11px] text-slate-600">หมายเหตุ: {detailTarget.schedule_note}</p>
                    )}
                    {detailTarget.status !== 'RESOLVED' && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => openScheduleModal(detailTarget)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                            detailTarget.schedule_status === 'ADMIN_PROPOSED'
                              ? 'bg-amber-500 hover:bg-amber-600 text-white'
                              : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200'
                          }`}
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          <span>
                            {detailTarget.schedule_status === 'ADMIN_PROPOSED'
                              ? 'ยืนยันเวลานัด / เสนอเวลาใหม่'
                              : 'ขอเปลี่ยนเวลานัด'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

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
                  <span className="font-black text-blue-900 block">ผลการตรวจสอบ / ข้อความจากเจ้าหน้าที่:</span>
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
                  {detailTarget.admin_note && (
                    <p className="text-blue-900 font-medium">{detailTarget.admin_note}</p>
                  )}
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

      {/* MODAL 3: ยืนยันหรือขอเปลี่ยนเวลานัดหมาย */}
      {scheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden my-auto">
            <div className="h-2 bg-gradient-to-r from-amber-500 to-indigo-600" />
            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-amber-600" />
                  <span>นัดหมายส่งคืน / รับชิ้นใหม่</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setScheduleTarget(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {scheduleTarget.schedule_status === 'ADMIN_PROPOSED' && (
                <>
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                    <p className="font-black text-amber-900">
                      เจ้าหน้าที่เสนอเวลานัดหมายใหม่:{' '}
                      {scheduleTarget.proposed_appointment_date || scheduleTarget.appointment_date}
                    </p>
                    {scheduleTarget.schedule_note && (
                      <p className="text-amber-800">หมายเหตุจากเจ้าหน้าที่: {scheduleTarget.schedule_note}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={savingSchedule}
                    onClick={() => handleScheduleResponse('CONFIRM_APPOINTMENT')}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>ยืนยันเวลานัดตามที่เจ้าหน้าที่เสนอ</span>
                  </button>
                </>
              )}

              <div className={scheduleTarget.schedule_status === 'ADMIN_PROPOSED' ? 'border-t border-slate-200 pt-3 space-y-2.5' : 'space-y-2.5'}>
                <p className="font-black text-slate-700">
                  {scheduleTarget.schedule_status === 'ADMIN_PROPOSED'
                    ? 'หรือไม่สะดวก? เสนอวัน-เวลาใหม่กลับไป:'
                    : 'เลือกวัน-เวลานัดใหม่ที่ต้องการเสนอเจ้าหน้าที่:'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={proposeDate}
                    onChange={(e) => setProposeDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800"
                  />
                  <input
                    type="time"
                    value={proposeTime}
                    onChange={(e) => setProposeTime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800"
                  />
                </div>
                <input
                  type="text"
                  value={proposeNote}
                  onChange={(e) => setProposeNote(e.target.value)}
                  placeholder="เหตุผลหรือหมายเหตุเพิ่มเติม (ไม่บังคับ)"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-slate-800"
                />
                <button
                  type="button"
                  disabled={savingSchedule}
                  onClick={() => handleScheduleResponse('PROPOSE_APPOINTMENT')}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black cursor-pointer"
                >
                  ส่งเวลาที่ขอเปลี่ยนใหม่ให้เจ้าหน้าที่
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: ยืนยันยกเลิกรายการแจ้ง */}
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
                  <h3 className="text-base font-black text-slate-900">ยืนยันยกเลิกรายการแจ้งชำรุด</h3>
                  <p className="text-xs text-slate-500">{deleteTarget.equipment_name}</p>
                </div>
              </div>
              <p className="text-xs text-slate-600">
                ต้องการยกเลิกรายการแจ้งชำรุดนี้ใช่หรือไม่? (ยกเลิกได้เฉพาะรายการที่เจ้าหน้าที่ยังไม่รับตรวจสอบ)
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ไม่ใช่
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
                >
                  {submitting ? 'กำลังลบ...' : 'ยืนยันยกเลิก'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
