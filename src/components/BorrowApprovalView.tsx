'use client';

import React, { useState, useEffect } from 'react';
import { 
  CheckSquare, CheckCircle2, XCircle, AlertCircle, Clock, 
  Calendar, Search, Filter, RefreshCw, Eye, User, Phone, 
  Building, Package, Box, Boxes, ArrowRight, MessageSquare, 
  Send, ShieldAlert, Sparkles, X, ChevronRight, FileText, Check, QrCode, Trash2
} from 'lucide-react';
import { BorrowRequestRecord, BorrowRequestItemDetail } from './EquipmentReservationView';
import EquipmentPreparationModal from './EquipmentPreparationModal';

interface BorrowApprovalViewProps {
  currentUser?: any;
}

export default function BorrowApprovalView({ currentUser }: BorrowApprovalViewProps) {
  const [requests, setRequests] = useState<BorrowRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'BORROWED' | 'RETURNED'>('PENDING');

  // Modal Action States
  const [selectedRequest, setSelectedRequest] = useState<BorrowRequestRecord | null>(null);
  const [approveModalItem, setApproveModalItem] = useState<BorrowRequestRecord | null>(null);
  const [rejectModalItem, setRejectModalItem] = useState<BorrowRequestRecord | null>(null);
  const [prepModalRequest, setPrepModalRequest] = useState<BorrowRequestRecord | null>(null);
  const [handoverModalItem, setHandoverModalItem] = useState<BorrowRequestRecord | null>(null);
  const [deleteModalItem, setDeleteModalItem] = useState<BorrowRequestRecord | null>(null);
  const [handoverNote, setHandoverNote] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [isRescheduleMode, setIsRescheduleMode] = useState(false);
  const [editBorrowDate, setEditBorrowDate] = useState('');
  const [editBorrowTime, setEditBorrowTime] = useState('');
  const [editReturnDate, setEditReturnDate] = useState('');
  const [editReturnTime, setEditReturnTime] = useState('');
  const [approveFormError, setApproveFormError] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Fetch Requests from API
  const fetchRequests = async (showRefreshAnimation = false) => {
    try {
      if (showRefreshAnimation) setRefreshing(true);
      else setLoading(true);

      const statusParam = statusFilter === 'ALL' ? '' : `&status=${statusFilter}`;
      const searchParam = search.trim() ? `&search=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/borrow?t=${Date.now()}${statusParam}${searchParam}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (data.requests) {
        setRequests(data.requests);
      }
    } catch (err) {
      console.error('Failed to fetch borrow requests:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [statusFilter]);

  // Debounced Search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchRequests();
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  // Calculate quick stats across all requests
  const pendingCount = requests.filter(r => r.status === 'PENDING').length;
  const approvedCount = requests.filter(r => r.status === 'APPROVED').length;
  const rejectedCount = requests.filter(r => r.status === 'REJECTED').length;
  const borrowedCount = requests.filter(r => r.status === 'BORROWED').length;

  // เปิดหน้าต่างยืนยันอนุมัติ / ปรับเวลานัดหมาย
  const openApproveModal = (req: BorrowRequestRecord, startInReschedule = false) => {
    const srcBorrow = (req.proposed_borrow_date || req.borrow_date || '').trim();
    const bParts = srcBorrow.split(/\s+/);
    setEditBorrowDate(bParts[0] || '');
    setEditBorrowTime(bParts[1] || '');

    const srcReturn = (req.proposed_return_date || req.return_date || '').trim();
    const rParts = srcReturn.split(/\s+/);
    setEditReturnDate(rParts[0] || '');
    setEditReturnTime(rParts[1] || '');

    setIsRescheduleMode(startInReschedule || req.reschedule_status === 'PENDING_USER');
    setAdminNote('');
    setApproveFormError(null);
    setApproveModalItem(req);
  };

  // กดปุ่มอนุมัติปกติ (ยืนยันตามเวลาเดิมของผู้ยื่นคำขอ)
  const handleConfirmApprove = async () => {
    if (!approveModalItem) return;
    setApproveFormError(null);
    setSubmittingAction(true);

    try {
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE',
          request_id: approveModalItem.id,
          admin_note:
            adminNote.trim() ||
            'อนุมัติการยืมเรียบร้อยแล้ว นักศึกษาสามารถมารับอุปกรณ์ได้ตามวันเวลาที่นัดหมาย',
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถอนุมัติคำขอได้');

      setNotification({
        type: 'success',
        message: `อนุมัติคำขอ "${approveModalItem.title || approveModalItem.request_no}" เรียบร้อยแล้ว`,
      });
      setApproveModalItem(null);
      setAdminNote('');
      fetchRequests(true);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmittingAction(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  // กดปุ่มส่งเวลานัดใหม่กลับให้ User เจ้าของรายการยืนยัน
  const handleSendReschedule = async () => {
    if (!approveModalItem) return;
    setApproveFormError(null);

    if (!editBorrowDate || !editReturnDate) {
      setApproveFormError('กรุณาระบุวันที่นัดรับและวันที่ส่งคืนใหม่ให้ครบถ้วน');
      return;
    }

    if (new Date(editReturnDate) < new Date(editBorrowDate)) {
      setApproveFormError('วันที่กำหนดส่งคืนต้องไม่ก่อนวันที่นัดรับอุปกรณ์');
      return;
    }

    const composedBorrow = editBorrowTime ? `${editBorrowDate} ${editBorrowTime}` : editBorrowDate;
    const composedReturn = editReturnTime ? `${editReturnDate} ${editReturnTime}` : editReturnDate;

    setSubmittingAction(true);
    try {
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'PROPOSE_SCHEDULE',
          request_id: approveModalItem.id,
          proposed_borrow_date: composedBorrow,
          proposed_return_date: composedReturn,
          reschedule_note:
            adminNote.trim() ||
            `เจ้าหน้าที่ขอเปลี่ยนเวลานัดรับเป็น ${composedBorrow} และกำหนดส่งคืน ${composedReturn}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถส่งคำขอเปลี่ยนเวลาได้');

      setNotification({
        type: 'success',
        message: `ส่งคำขอเปลี่ยนเวลานัดรับ-ส่งคืนกลับไปยัง "${approveModalItem.user_name}" เพื่อกดยืนยันเรียบร้อยแล้ว`,
      });
      setApproveModalItem(null);
      setAdminNote('');
      fetchRequests(true);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmittingAction(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  // Handle Reject Request
  const handleConfirmReject = async () => {
    if (!rejectModalItem) return;
    setSubmittingAction(true);

    try {
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REJECT',
          request_id: rejectModalItem.id,
          admin_note: adminNote.trim() || 'เจ้าหน้าที่ไม่อนุมัติคำขอ',
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถปฏิเสธคำขอได้');

      setNotification({
        type: 'success',
        message: `ปฏิเสธคำขอ "${rejectModalItem.title || rejectModalItem.request_no}" และคืนสต็อกเข้าสู่ระบบแล้ว`,
      });
      setRejectModalItem(null);
      setAdminNote('');
      fetchRequests(true);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmittingAction(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  // เปิดหน้าต่างยืนยันการส่งมอบอุปกรณ์กลางจอ
  const handleHandover = (req: BorrowRequestRecord) => {
    setHandoverNote('');
    setHandoverModalItem(req);
  };

  // กดยืนยันการส่งมอบอุปกรณ์จริงจากหน้าต่างกลางจอ
  const handleConfirmHandover = async () => {
    if (!handoverModalItem) return;
    setSubmittingAction(true);
    try {
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'HANDOVER',
          request_id: handoverModalItem.id,
          admin_note: handoverNote.trim() || 'ส่งมอบอุปกรณ์ให้แก่นักศึกษาแล้ว',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'เกิดข้อผิดพลาดในการส่งมอบ');

      setNotification({
        type: 'success',
        message: `บันทึกการส่งมอบอุปกรณ์สำหรับคำขอ "${handoverModalItem.title || handoverModalItem.request_no}" เรียบร้อยแล้ว`,
      });
      setHandoverModalItem(null);
      setHandoverNote('');
      fetchRequests(true);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmittingAction(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  // ลบรายการคำขอยืมที่มีสถานะ ไม่อนุมัติ (REJECTED)
  const handleConfirmDelete = async () => {
    if (!deleteModalItem) return;
    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/borrow?id=${deleteModalItem.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถลบรายการคำขอได้');

      setNotification({
        type: 'success',
        message: `ลบรายการคำขอ "${deleteModalItem.title || deleteModalItem.request_no}" เรียบร้อยแล้ว`,
      });
      setDeleteModalItem(null);
      fetchRequests(true);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmittingAction(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  // Parse items_json
  const parseItems = (jsonStr?: string): BorrowRequestItemDetail[] => {
    if (!jsonStr) return [];
    try {
      const p = JSON.parse(jsonStr);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  };

  // Status Badge Helper
  const renderStatusBadge = (status: string, prepStatus?: string, rescheduleStatus?: string) => {
    switch (status) {
      case 'PENDING':
        if (rescheduleStatus === 'PENDING_USER') {
          return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-blue-700 border border-blue-300 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              รอผู้ยืมยืนยันเวลาใหม่
            </span>
          );
        }
        if (rescheduleStatus === 'USER_COUNTERED') {
          return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-purple-50 text-purple-700 border border-purple-300 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-purple-600 animate-pulse" />
              ผู้ยืมเสนอเวลาใหม่
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-700 border border-amber-200 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            รอการอนุมัติ
          </span>
        );
      case 'APPROVED':
        if (prepStatus === 'READY') {
          return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-300 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              จัดเตรียมครบแล้ว (พร้อมส่งมอบ)
            </span>
          );
        }
        if (prepStatus === 'PARTIAL') {
          return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-orange-50 text-orange-700 border border-orange-300 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
              กำลังจัดเตรียมอุปกรณ์
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            อนุมัติแล้ว (รอจัดเตรียม)
          </span>
        );
      case 'BORROWED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
            ส่งมอบแล้ว (กำลังยืม)
          </span>
        );
      case 'RETURNED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-slate-100 text-slate-700 border border-slate-200">
            <span className="w-2 h-2 rounded-full bg-slate-400" />
            คืนสำเร็จแล้ว
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            ไม่อนุมัติ
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
              <CheckSquare className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                อนุมัติคำขอยืมอุปกรณ์
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                ตรวจสอบความถูกต้อง ตารางเวลา และพิจารณาอนุมัติหรือไม่อนุมัติคำขอยืมจากนักศึกษา
              </p>
            </div>
          </div>
        </div>

        {/* Sync Data Button */}
        <button
          type="button"
          onClick={() => fetchRequests(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 text-slate-700 hover:text-blue-700 text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer self-start sm:self-auto shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-600' : 'text-slate-500'}`} />
          <span>{refreshing ? 'กำลังซิงค์ข้อมูล...' : 'ซิงค์ข้อมูลคำขอ'}</span>
        </button>
      </div>

      {/* Notification Toast Banner */}
      {notification && (
        <div className={`p-4 rounded-2xl border text-xs sm:text-sm font-bold flex items-center gap-3 shadow-xs animate-in fade-in slide-in-from-top-2 ${
          notification.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
            : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* 2. KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: รออนุมัติ (Pending) */}
        <div 
          onClick={() => setStatusFilter('PENDING')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer group ${
            statusFilter === 'PENDING'
              ? 'bg-amber-50/70 border-amber-300 shadow-sm ring-2 ring-amber-400/20'
              : 'bg-white border-slate-200 hover:border-amber-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-amber-700 uppercase tracking-wider">
              รอการอนุมัติ
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center font-bold">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">
              {pendingCount}
            </span>
            <span className="text-xs text-slate-500 font-bold">รายการ</span>
          </div>
          <p className="text-[11px] text-amber-600 font-medium mt-1">
            {pendingCount > 0 ? '• มีคำขอที่ต้องตรวจสอบ' : 'ไม่มีคำขอค้างรอ'}
          </p>
        </div>

        {/* Card 2: อนุมัติแล้ว (Approved) */}
        <div 
          onClick={() => setStatusFilter('APPROVED')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer group ${
            statusFilter === 'APPROVED'
              ? 'bg-emerald-50/70 border-emerald-300 shadow-sm ring-2 ring-emerald-400/20'
              : 'bg-white border-slate-200 hover:border-emerald-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-emerald-700 uppercase tracking-wider">
              อนุมัติแล้ว
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">
              {approvedCount}
            </span>
            <span className="text-xs text-slate-500 font-bold">รายการ</span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium mt-1">รอนักศึกษามารับอุปกรณ์</p>
        </div>

        {/* Card 3: กำลังยืมอยู่ (Borrowed) */}
        <div 
          onClick={() => setStatusFilter('BORROWED')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer group ${
            statusFilter === 'BORROWED'
              ? 'bg-blue-50/70 border-blue-300 shadow-sm ring-2 ring-blue-400/20'
              : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-blue-700 uppercase tracking-wider">
              ส่งมอบแล้ว (กำลังยืม)
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">
              {borrowedCount}
            </span>
            <span className="text-xs text-slate-500 font-bold">รายการ</span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium mt-1">อุปกรณ์อยู่ในมือนักศึกษา</p>
        </div>

        {/* Card 4: ไม่อนุมัติ (Rejected) */}
        <div 
          onClick={() => setStatusFilter('REJECTED')}
          className={`p-5 rounded-3xl border transition-all cursor-pointer group ${
            statusFilter === 'REJECTED'
              ? 'bg-rose-50/70 border-rose-300 shadow-sm ring-2 ring-rose-400/20'
              : 'bg-white border-slate-200 hover:border-rose-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-rose-700 uppercase tracking-wider">
              ไม่อนุมัติ
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">
              {rejectedCount}
            </span>
            <span className="text-xs text-slate-500 font-bold">รายการ</span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium mt-1">คืนสต็อกเข้าคลังแล้ว</p>
        </div>
      </div>

      {/* 3. Search & Status Filter Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Search Bar */}
        <div className="relative flex-1 max-w-md">
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="ค้นหาชื่อรายการ, รหัสคำขอ, ชื่อนักศึกษา, หรืออุปกรณ์..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-10 py-3 bg-white border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-xs transition-all"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
          <button
            type="button"
            onClick={() => setStatusFilter('PENDING')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              statusFilter === 'PENDING'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>รอการอนุมัติ</span>
            {pendingCount > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                statusFilter === 'PENDING' ? 'bg-amber-700 text-white' : 'bg-amber-100 text-amber-800'
              }`}>
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('APPROVED')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              statusFilter === 'APPROVED'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>อนุมัติแล้ว</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('BORROWED')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              statusFilter === 'BORROWED'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>กำลังยืม</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('REJECTED')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              statusFilter === 'REJECTED'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>ไม่อนุมัติ</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
              statusFilter === 'ALL'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            ทั้งหมด
          </button>
        </div>
      </div>

      {/* 4. Requests Approval Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-black text-slate-700 bg-slate-50/70">
                <th className="px-6 py-5">ชื่อรายการ / คำขอ</th>
                <th className="px-6 py-5">ผู้ยื่นคำขอ</th>
                <th className="px-6 py-5">อุปกรณ์ที่ขอเบิก/ยืม</th>
                <th className="px-6 py-5">วัน-เวลานัดรับ & ส่งคืน</th>
                <th className="px-6 py-5 text-center">สถานะ</th>
                <th className="px-6 py-5 text-center min-w-[200px]">การจัดการของเจ้าหน้าที่</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              {loading && requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-20 text-center text-slate-400 font-medium">
                    <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    <span>กำลังโหลดรายการคำขอยืม...</span>
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-20 text-center text-slate-400 font-medium">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3 shadow-inner">
                        <CheckSquare className="w-8 h-8" />
                      </div>
                      <p className="text-base font-extrabold text-slate-700">ไม่พบรายการคำขอยืม</p>
                      <p className="text-xs text-slate-400 font-medium mt-1">
                        {statusFilter === 'PENDING'
                          ? 'ยอดเยี่ยม! ไม่มีรายการคำขอที่รอการอนุมัติในขณะนี้'
                          : 'ไม่พบรายการคำขอที่ตรงกับเงื่อนไขการค้นหา'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                requests.map((req) => {
                  const items = parseItems(req.items_json);
                  const isPending = req.status === 'PENDING';
                  const isApproved = req.status === 'APPROVED';

                  return (
                    <tr 
                      key={req.id} 
                      className={`transition-colors group hover:bg-slate-50/80 ${
                        isPending ? 'bg-amber-50/20' : ''
                      }`}
                    >
                      {/* ชื่อรายการ & รหัสคำขอ */}
                      <td className="px-6 py-4.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-slate-900 text-sm sm:text-base group-hover:text-blue-600 transition-colors">
                              {req.title || req.equipment_name || 'รายการยืม/เบิกอุปกรณ์'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 font-mono text-[11px] font-bold">
                              {req.request_no}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              ยื่นเมื่อ {new Date(req.created_at).toLocaleDateString('th-TH', { dateStyle: 'short' })}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 truncate max-w-xs" title={req.purpose}>
                            วัตถุประสงค์: {req.purpose}
                          </p>
                        </div>
                      </td>

                      {/* ข้อมูลผู้ยื่นคำขอ (นักศึกษา) */}
                      <td className="px-6 py-4.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 font-extrabold text-slate-900 text-xs">
                            <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>{req.user_name}</span>
                          </div>
                          <p className="text-[11px] font-mono text-slate-500 font-bold pl-5">
                            {req.user_student_id}
                          </p>
                          {(req as any).user_phone && (
                            <p className="text-[11px] text-slate-400 pl-5 flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{(req as any).user_phone}</span>
                            </p>
                          )}
                        </div>
                      </td>

                      {/* รายการอุปกรณ์ที่ขอเบิก/ยืม */}
                      <td className="px-6 py-4.5">
                        {items.length > 0 ? (
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5 max-w-xs">
                              {items.slice(0, 2).map((it, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700"
                                >
                                  <span className="truncate max-w-[110px]">{it.name}</span>
                                  <span className="text-blue-600 font-extrabold">x{it.quantity}</span>
                                </span>
                              ))}
                              {items.length > 2 && (
                                <span className="px-2 py-0.5 rounded-lg text-xs font-black bg-blue-50 text-blue-600 border border-blue-200">
                                  +{items.length - 2} รายการ
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-bold text-slate-400">
                              รวม {items.length} ชนิด (ทั้งหมด {req.quantity} ชิ้น)
                            </p>
                          </div>
                        ) : (
                          <div className="text-xs font-bold text-slate-700">
                            <span>{req.equipment_name}</span>
                            <span className="text-blue-600 ml-1 font-extrabold">({req.quantity} ชิ้น)</span>
                          </div>
                        )}
                      </td>

                      {/* วันเวลานัดรับ & ส่งคืน */}
                      <td className="px-6 py-4.5">
                        <div className="space-y-1.5 text-xs font-bold text-slate-700">
                          <div className="flex items-center gap-1.5 text-blue-700">
                            <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>นัดรับ: {req.borrow_date || '-'}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-indigo-700">
                            <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>ส่งคืน: {req.return_date || '-'}</span>
                          </div>
                          {req.reschedule_status === 'PENDING_USER' && req.proposed_borrow_date && (
                            <div className="mt-1 p-2 rounded-lg bg-blue-50 border border-blue-200 text-[11px] text-blue-800 space-y-0.5">
                              <p className="font-black text-blue-700">เสนอเวลาใหม่รอผู้ยืมยืนยัน:</p>
                              <p>รับ: {req.proposed_borrow_date}</p>
                              <p>คืน: {req.proposed_return_date}</p>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* สถานะ */}
                      <td className="px-6 py-4.5 text-center">
                        {renderStatusBadge(req.status, req.prep_status, req.reschedule_status)}
                      </td>

                      {/* การจัดการของเจ้าหน้าที่ (Admin Actions) */}
                      <td className="px-6 py-4.5 text-center">
                        {isPending ? (
                          <div className="flex items-center justify-center gap-2">
                            {/* ปุ่มอนุมัติ / ปรับเวลา */}
                            <button
                              type="button"
                              onClick={() => openApproveModal(req)}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl active:scale-95 text-white text-xs font-black shadow-sm transition-all cursor-pointer ${
                                req.reschedule_status === 'PENDING_USER'
                                  ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20'
                                  : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                              <span>
                                {req.reschedule_status === 'PENDING_USER' ? 'แก้ไขเวลานัด' : 'อนุมัติ'}
                              </span>
                            </button>

                            {/* ปุ่มไม่อนุมัติ */}
                            <button
                              type="button"
                              onClick={() => {
                                setAdminNote('');
                                setRejectModalItem(req);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 active:scale-95 text-xs font-black transition-all cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5 stroke-[3]" />
                              <span>ไม่อนุมัติ</span>
                            </button>

                            {/* ปุ่มดูรายละเอียด */}
                            <button
                              type="button"
                              onClick={() => setSelectedRequest(req)}
                              title="ดูรายละเอียดฉบับเต็ม"
                              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                        ) : isApproved ? (
                          <div className="flex items-center justify-center gap-2">
                            {req.prep_status !== 'READY' ? (
                              /* ปุ่มจัดเตรียมอุปกรณ์ = สีส้ม */
                              <button
                                type="button"
                                onClick={() => setPrepModalRequest(req)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black shadow-sm shadow-orange-500/20 transition-all active:scale-95 cursor-pointer"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                <span>
                                  {req.prep_status === 'PARTIAL'
                                    ? 'จัดเตรียมต่อ'
                                    : 'จัดเตรียมอุปกรณ์'}
                                </span>
                              </button>
                            ) : (
                              <>
                                {/* ปุ่มส่งมอบอุปกรณ์ = สีเขียว */}
                                <button
                                  type="button"
                                  onClick={() => handleHandover(req)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm shadow-emerald-500/20 transition-all active:scale-95 cursor-pointer"
                                >
                                  <Package className="w-3.5 h-3.5" />
                                  <span>ส่งมอบอุปกรณ์</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPrepModalRequest(req)}
                                  title="ตรวจสอบรายการที่จัดเตรียมแล้ว"
                                  className="p-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition-colors cursor-pointer"
                                >
                                  <QrCode className="w-4 h-4" />
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => setSelectedRequest(req)}
                              title="ดูรายละเอียดฉบับเต็ม"
                              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedRequest(req)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              <span>ดูข้อมูล</span>
                            </button>

                            {req.status === 'REJECTED' && (
                              <button
                                type="button"
                                onClick={() => setDeleteModalItem(req)}
                                title="ลบรายการที่ไม่อนุมัติ"
                                className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 active:scale-95 transition-all cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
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

      {/* 5. MODAL: ยืนยันการอนุมัติคำขอ (แยกปุ่มกำหนดเวลานัดใหม่อยู่ซ้ายล่าง ไม่บังคับเปลี่ยน) */}
      {approveModalItem && (() => {
        const composedBorrow = editBorrowTime ? `${editBorrowDate} ${editBorrowTime}` : editBorrowDate;
        const composedReturn = editReturnTime ? `${editReturnDate} ${editReturnTime}` : editReturnDate;
        const origBorrow = (approveModalItem.borrow_date || '').trim();
        const origReturn = (approveModalItem.return_date || '').trim();

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
            <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-auto">
              <div
                className={`h-2 transition-colors ${
                  isRescheduleMode
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                }`}
              />

              <div className="p-6 max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 transition-colors ${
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
                          ? 'กำหนดวัน-เวลานัดรับและส่งคืนใหม่'
                          : 'ยืนยันการอนุมัติคำขอยืมอุปกรณ์'}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {isRescheduleMode
                          ? 'เลือกวัน-เวลาที่สะดวกแล้วส่งคำขอกลับไปให้ผู้ยืมกดยืนยัน'
                          : 'โปรดตรวจสอบข้อมูลก่อนยืนยันการอนุมัติเพื่อแจ้งเตือนนักศึกษา'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setApproveModalItem(null)}
                    className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {approveFormError && (
                  <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{approveFormError}</span>
                  </div>
                )}

                {/* สรุปข้อมูลคำขอ (แสดงแบบเรียบง่ายในโหมดอนุมัติปกติ) */}
                <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-bold">ชื่อรายการ:</span>
                    <span className="font-extrabold text-slate-900 text-right">
                      {approveModalItem.title || approveModalItem.request_no}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-bold">ผู้ยื่นคำขอ:</span>
                    <span className="font-extrabold text-slate-900 text-right">
                      {approveModalItem.user_name} ({approveModalItem.user_student_id})
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-bold">วัน-เวลานัดรับ:</span>
                    <span className="font-extrabold text-blue-700">{origBorrow || '-'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-bold">กำหนดส่งคืน:</span>
                    <span className="font-extrabold text-indigo-700">{origReturn || '-'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-bold">จำนวนอุปกรณ์:</span>
                    <span className="font-extrabold text-slate-900">{approveModalItem.quantity} ชิ้น</span>
                  </div>
                </div>

                {/* แสดงช่องกำหนดเวลาใหม่ เฉพาะเมื่อกดปุ่ม "กำหนดเวลานัดใหม่" เท่านั้น */}
                {isRescheduleMode && (
                  <div className="mt-4 p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-3 animate-in fade-in duration-150">
                    <span className="text-xs font-black text-blue-900 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-blue-600" />
                      ระบุวัน-เวลานัดรับ & ส่งคืนใหม่ที่สะดวก:
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          วันที่นัดรับอุปกรณ์ <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={editBorrowDate}
                          onChange={(e) => setEditBorrowDate(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          เวลานัดรับอุปกรณ์
                        </label>
                        <input
                          type="time"
                          value={editBorrowTime}
                          onChange={(e) => setEditBorrowTime(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          วันที่กำหนดส่งคืน <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={editReturnDate}
                          onChange={(e) => setEditReturnDate(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          เวลากำหนดส่งคืน (ถ้ามี)
                        </label>
                        <input
                          type="time"
                          value={editReturnTime}
                          onChange={(e) => setEditReturnTime(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white border border-blue-200 text-[11px] text-blue-900">
                      <span className="font-bold">เวลาที่จะส่งให้ผู้ยืมยืนยัน: </span>
                      <span className="font-black text-blue-700">รับ {composedBorrow || '-'}</span>
                      <span> • </span>
                      <span className="font-black text-indigo-700">คืน {composedReturn || '-'}</span>
                    </div>
                  </div>
                )}

                {/* ข้อความบันทึกของเจ้าหน้าที่ (Admin Note) */}
                <div className="mt-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isRescheduleMode
                      ? 'เหตุผลที่ขอเปลี่ยนเวลานัด / ข้อความถึงผู้ยืม:'
                      : 'ข้อความบันทึก/คำแนะนำแก่นักศึกษา (ไม่บังคับ):'}
                  </label>
                  <textarea
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder={
                      isRescheduleMode
                        ? 'เช่น ช่วงเวลาเดิมเจ้าหน้าที่ติดสอน ขอเลื่อนมารับช่วงบ่ายแทนนะครับ...'
                        : 'เช่น มารับอุปกรณ์ได้ที่เคาน์เตอร์ FabLab ชั้น 2 พร้อมบัตรนักศึกษา...'
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white resize-none"
                  />
                </div>

                {/* Action Buttons: ซ้ายล่าง = ปุ่มกำหนดเวลานัดใหม่ / สลับกลับ, ขวาล่าง = ยกเลิก + ยืนยัน */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                  {/* ซ้ายล่าง: ปุ่มแยกสำหรับการกำหนด/เปลี่ยนเวลานัดหมาย */}
                  {!isRescheduleMode ? (
                    <button
                      type="button"
                      onClick={() => {
                        setApproveFormError(null);
                        setIsRescheduleMode(true);
                      }}
                      disabled={submittingAction}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black transition-all cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>กำหนดเวลานัดใหม่</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setApproveFormError(null);
                        setIsRescheduleMode(false);
                      }}
                      disabled={submittingAction}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                    >
                      <span>← กลับหน้าอนุมัติปกติ</span>
                    </button>
                  )}

                  {/* ขวาล่าง: ยกเลิก + ยืนยันอนุมัติ หรือ ส่งเวลานัดใหม่ */}
                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => setApproveModalItem(null)}
                      disabled={submittingAction}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                    >
                      ยกเลิก
                    </button>

                    {!isRescheduleMode ? (
                      <button
                        type="button"
                        onClick={handleConfirmApprove}
                        disabled={submittingAction}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md shadow-emerald-500/25 transition-all cursor-pointer"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>{submittingAction ? 'กำลังบันทึก...' : 'ยืนยันอนุมัติคำขอ'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSendReschedule}
                        disabled={submittingAction}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-md shadow-blue-500/25 transition-all cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{submittingAction ? 'กำลังส่งคำขอ...' : 'ส่งเวลานัดใหม่ให้ผู้ยืม'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 6. MODAL: ปฏิเสธคำขอ (Reject Modal) */}
      {rejectModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="h-2 bg-rose-600" />
            
            <div className="p-6">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mb-4">
                <XCircle className="w-7 h-7" />
              </div>

              <h3 className="text-lg font-black text-slate-900">
                ไม่อนุมัติคำขอยืมอุปกรณ์
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                การไม่อนุมัติจะยกเลิกคำขอนี้ และคืนจำนวนคงเหลือของอุปกรณ์กลับเข้าสู่ระบบทันที
              </p>

              {/* สรุปข้อมูลคำขอ */}
              <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-bold">ชื่อรายการ:</span>
                  <span className="font-extrabold text-slate-900">{rejectModalItem.title || rejectModalItem.request_no}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-bold">ผู้ยื่นคำขอ:</span>
                  <span className="font-extrabold text-slate-900">{rejectModalItem.user_name} ({rejectModalItem.user_student_id})</span>
                </div>
              </div>

              {/* ระบุเหตุผลที่ไม่อนุมัติ */}
              <div className="mt-4">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ระบุเหตุผลที่ไม่อนุมัติ <span className="text-rose-500">*</span>:
                </label>
                <textarea
                  rows={3}
                  required
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="เช่น อุปกรณ์ชนิดนี้อยู่ระหว่างซ่อมบำรุง, ตารางเวลาใช้งานชนกับรายวิชาหลัก..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRejectModalItem(null)}
                  disabled={submittingAction}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReject}
                  disabled={submittingAction}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md shadow-rose-500/25 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4 stroke-[3]" />
                  <span>{submittingAction ? 'กำลังบันทึก...' : 'ยืนยันไม่อนุมัติ'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. MODAL: ดูรายละเอียดคำขอฉบับเต็ม (Detail Modal) */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 shrink-0" />
            
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-lg font-black text-slate-900">
                    {selectedRequest.title || selectedRequest.equipment_name || 'รายละเอียดคำขอยืม'}
                  </h3>
                  {renderStatusBadge(selectedRequest.status, selectedRequest.prep_status, selectedRequest.reschedule_status)}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono font-bold">
                  <span>{selectedRequest.request_no}</span>
                  <span>•</span>
                  <span className="font-sans font-medium">ยื่นคำขอเมื่อ {new Date(selectedRequest.created_at).toLocaleDateString('th-TH', { dateStyle: 'medium' })}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-700">
              {/* ข้อมูลวันเวลา */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-100 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-slate-500">วัน-เวลานัดรับอุปกรณ์</span>
                    <p className="text-sm font-extrabold text-blue-900">{selectedRequest.borrow_date || '-'}</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-slate-500">วันที่กำหนดส่งคืน</span>
                    <p className="text-sm font-extrabold text-indigo-900">{selectedRequest.return_date || '-'}</p>
                  </div>
                </div>
              </div>

              {/* ข้อมูลผู้ยื่นคำขอ */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">ข้อมูลนักศึกษาผู้ยื่นคำขอ</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 font-bold block">ชื่อ-นามสกุล:</span>
                    <span className="font-extrabold text-slate-900">{selectedRequest.user_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-bold block">รหัสนักศึกษา:</span>
                    <span className="font-extrabold text-slate-900 font-mono">{selectedRequest.user_student_id}</span>
                  </div>
                  {(selectedRequest as any).user_department && (
                    <div>
                      <span className="text-slate-500 font-bold block">สาขาวิชา/ภาควิชา:</span>
                      <span className="font-semibold text-slate-800">{(selectedRequest as any).user_department}</span>
                    </div>
                  )}
                  {(selectedRequest as any).user_phone && (
                    <div>
                      <span className="text-slate-500 font-bold block">เบอร์โทรศัพท์:</span>
                      <span className="font-semibold text-slate-800">{(selectedRequest as any).user_phone}</span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <span className="text-slate-500 font-bold block mb-1">วัตถุประสงค์การยืม:</span>
                  <p className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800">
                    {selectedRequest.purpose}
                  </p>
                </div>

                {selectedRequest.admin_note && (
                  <div className="pt-2 border-t border-slate-200">
                    <span className="text-amber-700 font-bold block mb-1">บันทึกของเจ้าหน้าที่:</span>
                    <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                      {selectedRequest.admin_note}
                    </p>
                  </div>
                )}
              </div>

              {/* รายการอุปกรณ์ */}
              <div>
                <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider mb-2.5">
                  รายการอุปกรณ์ในคำขอ ({selectedRequest.quantity} ชิ้น)
                </h4>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                  {(() => {
                    const items = parseItems(selectedRequest.items_json);
                    if (items.length === 0) {
                      return (
                        <div className="p-3.5 text-xs text-slate-700 font-bold flex justify-between">
                          <span>{selectedRequest.equipment_name}</span>
                          <span className="text-blue-600 font-black">{selectedRequest.quantity} ชิ้น</span>
                        </div>
                      );
                    }
                    return items.map((it, idx) => (
                      <div key={idx} className="p-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                            {it.image_url ? (
                              <img src={it.image_url} alt={it.name} className="w-full h-full object-cover" />
                            ) : (
                              <Package className="w-5 h-5 text-slate-400" />
                            )}
                          </div>
                          <div>
                            <p className="font-extrabold text-slate-900 text-xs">{it.name}</p>
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 font-medium">
                              <span>รหัส: {it.code || '-'}</span>
                              {it.item_type && (
                                <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-bold">
                                  {it.item_type}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-black text-blue-600">
                          {it.quantity} {it.unit || 'ชิ้น'}
                        </span>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              <div>
                {selectedRequest.status === 'PENDING' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const reqToApprove = selectedRequest;
                        setSelectedRequest(null);
                        openApproveModal(reqToApprove);
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm transition-all cursor-pointer"
                    >
                      อนุมัติคำขอ
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRequest(null);
                        setRejectModalItem(selectedRequest);
                      }}
                      className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black transition-all cursor-pointer"
                    >
                      ไม่อนุมัติ
                    </button>
                  </div>
                )}
                {selectedRequest.status === 'APPROVED' && selectedRequest.prep_status !== 'READY' && (
                  <button
                    type="button"
                    onClick={() => {
                      const reqToPrep = selectedRequest;
                      setSelectedRequest(null);
                      setPrepModalRequest(reqToPrep);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black shadow-sm shadow-orange-500/20 transition-all cursor-pointer"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>จัดเตรียมอุปกรณ์ (สแกน QR)</span>
                  </button>
                )}
                {selectedRequest.status === 'APPROVED' && selectedRequest.prep_status === 'READY' && (
                  <button
                    type="button"
                    onClick={() => {
                      const reqToHandover = selectedRequest;
                      setSelectedRequest(null);
                      handleHandover(reqToHandover);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm shadow-emerald-500/20 transition-all cursor-pointer"
                  >
                    <Package className="w-4 h-4" />
                    <span>ส่งมอบอุปกรณ์</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. MODAL: ยืนยันการส่งมอบอุปกรณ์กลางจอ (Handover Confirmation Modal) */}
      {handoverModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-auto">
            <div className="h-2 bg-gradient-to-r from-emerald-500 to-teal-500" />

            <div className="p-6">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
                    <Package className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      ยืนยันการส่งมอบอุปกรณ์
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      ตรวจสอบข้อมูลผู้รับมอบก่อนกดยืนยันการส่งมอบอุปกรณ์ออกจากห้องปฏิบัติการ
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHandoverModalItem(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* สรุปรายละเอียดการส่งมอบ */}
              <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">ชื่อรายการ:</span>
                  <span className="font-extrabold text-slate-900 text-right">
                    {handoverModalItem.title || handoverModalItem.request_no}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">รหัสคำขอ:</span>
                  <span className="font-mono font-extrabold text-slate-700">
                    {handoverModalItem.request_no}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">ผู้รับมอบอุปกรณ์:</span>
                  <span className="font-extrabold text-emerald-700 text-right">
                    {handoverModalItem.user_name} ({handoverModalItem.user_student_id})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">จำนวนที่ส่งมอบ:</span>
                  <span className="font-extrabold text-slate-900">
                    {handoverModalItem.quantity} ชิ้น (จัดเตรียมครบถ้วนแล้ว)
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">กำหนดส่งคืน:</span>
                  <span className="font-extrabold text-indigo-700">
                    {handoverModalItem.return_date || '-'}
                  </span>
                </div>
              </div>

              {/* หมายเหตุการส่งมอบ (ไม่บังคับ) */}
              <div className="mt-4">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  บันทึกหมายเหตุการส่งมอบ (ไม่บังคับ):
                </label>
                <textarea
                  rows={2}
                  value={handoverNote}
                  onChange={(e) => setHandoverNote(e.target.value)}
                  placeholder="เช่น นักศึกษามารับด้วยตนเอง ตรวจเช็คสภาพอุปกรณ์เรียบร้อย..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white resize-none"
                />
              </div>

              {/* ปุ่มกด */}
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setHandoverModalItem(null)}
                  disabled={submittingAction}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleConfirmHandover}
                  disabled={submittingAction}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md shadow-emerald-500/25 transition-all cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>{submittingAction ? 'กำลังบันทึก...' : 'ยืนยันส่งมอบอุปกรณ์'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8.5 MODAL: ยืนยันการลบรายการที่ไม่อนุมัติกลางจอ (Delete Confirmation Modal) */}
      {deleteModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden my-auto">
            <div className="h-2 bg-rose-600" />

            <div className="p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shrink-0">
                    <Trash2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      ยืนยันการลบรายการคำขอ
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      รายการที่มีสถานะไม่อนุมัตินี้จะถูกลบออกจากระบบอย่างถาวร
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteModalItem(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">ชื่อรายการ:</span>
                  <span className="font-extrabold text-slate-900 text-right">
                    {deleteModalItem.title || deleteModalItem.request_no}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">รหัสคำขอ:</span>
                  <span className="font-mono font-bold text-slate-700">{deleteModalItem.request_no}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">ผู้ยื่นคำขอ:</span>
                  <span className="font-extrabold text-slate-900 text-right">
                    {deleteModalItem.user_name} ({deleteModalItem.user_student_id})
                  </span>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeleteModalItem(null)}
                  disabled={submittingAction}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={submittingAction}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md shadow-rose-500/25 transition-all cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{submittingAction ? 'กำลังลบ...' : 'ยืนยันการลบ'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. MODAL: จัดเตรียมอุปกรณ์ & สแกน QR Code ยืนยันทุกชิ้น */}
      <EquipmentPreparationModal
        isOpen={Boolean(prepModalRequest)}
        request={prepModalRequest}
        onClose={() => setPrepModalRequest(null)}
        onSaved={(msg) => {
          setNotification({ type: 'success', message: msg });
          fetchRequests(true);
          setTimeout(() => setNotification(null), 5000);
        }}
      />
    </div>
  );
}
