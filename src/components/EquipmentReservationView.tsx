'use client';

import React, { useState, useEffect } from 'react';
import { 
  Search, SlidersHorizontal, Plus, PlusCircle, CheckCircle2, 
  AlertCircle, Package, Calendar, Clock, ArrowRight, X, 
  Sparkles, ShieldCheck, ChevronDown, RefreshCw, FileText,
  Box, Boxes, ShoppingCart, Trash2, Minus, Eye, User, Info
} from 'lucide-react';
import { EquipmentData } from './EquipmentModal';
import EquipmentDetailModal from './EquipmentDetailModal';

export interface BorrowRequestItemDetail {
  equipment_id: number;
  code?: string;
  name: string;
  quantity: number;
  unit?: string;
  item_type?: string;
  category?: string;
  location?: string;
  image_url?: string;
}

export interface BorrowRequestRecord {
  id: number;
  request_no: string;
  user_id: number;
  user_name: string;
  user_student_id: string;
  equipment_id: number;
  equipment_code: string;
  equipment_name: string;
  quantity: number;
  borrow_date: string;
  return_date: string;
  purpose: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'BORROWED' | 'RETURNED' | 'OVERDUE';
  prep_status?: 'NONE' | 'PARTIAL' | 'READY';
  prepared_items_json?: string;
  reschedule_status?: 'NONE' | 'PENDING_USER' | 'CONFIRMED_BY_USER' | 'USER_COUNTERED' | 'DECLINED_BY_USER';
  proposed_borrow_date?: string;
  proposed_return_date?: string;
  reschedule_note?: string;
  return_req_status?: 'NONE' | 'PENDING_INSPECTION' | 'WAITING_DROP_OFF' | 'INSPECTING' | 'RESCHEDULE_RETURN' | 'CONFIRMED_RETURN_TIME' | 'PARTIAL_CHECK' | 'COMPLETED';
  return_appointment_date?: string;
  proposed_return_appt?: string;
  return_note?: string;
  returned_items_json?: string;
  returned_at?: string;
  admin_note?: string;
  title?: string;
  items_json?: string;
  created_at: string;
}

interface CartItem {
  equipment: EquipmentData;
  quantity: number;
}

interface EquipmentReservationViewProps {
  currentUser?: any;
}

export default function EquipmentReservationView({ currentUser }: EquipmentReservationViewProps) {
  const [requestsList, setRequestsList] = useState<BorrowRequestRecord[]>([]);
  const [availableList, setAvailableList] = useState<EquipmentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  // Modal State for viewing equipment details or request details
  const [detailItem, setDetailItem] = useState<EquipmentData | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<BorrowRequestRecord | null>(null);

  // Modal State สำหรับให้ User เจ้าของรายการกดยืนยัน / เสนอเวลาใหม่ เมื่อ Admin ขอเลื่อนเวลา
  const [rescheduleTarget, setRescheduleTarget] = useState<BorrowRequestRecord | null>(null);
  const [isCounterMode, setIsCounterMode] = useState(false);
  const [counterBorrowDate, setCounterBorrowDate] = useState('');
  const [counterBorrowTime, setCounterBorrowTime] = useState('');
  const [counterReturnDate, setCounterReturnDate] = useState('');
  const [counterReturnTime, setCounterReturnTime] = useState('');
  const [counterUserNote, setCounterUserNote] = useState('');
  const [respondingSchedule, setRespondingSchedule] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BorrowRequestRecord | null>(null);
  const [deletingRequest, setDeletingRequest] = useState(false);

  // Modal State for creating borrow request
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [requestTitle, setRequestTitle] = useState('');
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentData | null>(null);
  const [addItemQty, setAddItemQty] = useState(1);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [modalSearch, setModalSearch] = useState('');
  const [modalFilterType, setModalFilterType] = useState<'ALL' | 'ครุภัณฑ์' | 'เบิกจ่าย'>('ALL');
  
  // Form State
  const [borrowDate, setBorrowDate] = useState('');
  const [borrowTime, setBorrowTime] = useState('09:00');
  const [returnDate, setReturnDate] = useState('');
  const [purpose, setPurpose] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Set default dates and times on load
  useEffect(() => {
    const today = new Date();
    const next7Days = new Date(today);
    next7Days.setDate(today.getDate() + 7);

    const formatDate = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const currentHour = today.getHours();
    const nextHour = (currentHour + 1) % 24;
    const defaultTime = `${String(nextHour).padStart(2, '0')}:00`;

    setBorrowDate(formatDate(today));
    setBorrowTime(defaultTime);
    setReturnDate(formatDate(next7Days));
  }, []);

  // Fetch borrow requests list (ดึงรายการยืม/เบิกอุปกรณ์ทั้งหมด)
  const fetchRequests = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/borrow?search=${encodeURIComponent(search)}&t=${Date.now()}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (data.requests) {
        setRequestsList(data.requests);
      }
    } catch (err) {
      console.error('Failed to load borrow requests:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch available equipment list for borrow modal (เฉพาะรายการที่พร้อมให้ยืม)
  const fetchAvailableEquipment = async (): Promise<EquipmentData[]> => {
    try {
      const res = await fetch(`/api/equipment?status=AVAILABLE&limit=100&t=${Date.now()}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (data.items) {
        setAvailableList(data.items);
        return data.items;
      }
    } catch (err) {
      console.error('Failed to load available equipment list:', err);
    }
    return [];
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchRequests();
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    fetchAvailableEquipment();
  }, []);

  // Calculate total units in cart
  const totalCartUnits = cart.reduce((sum, it) => sum + it.quantity, 0);

  // Handle open modal for specific item or general
  const handleOpenBorrowModal = async (item?: EquipmentData) => {
    setError(null);
    setModalSearch('');
    setModalFilterType('ALL');
    const availableItems = await fetchAvailableEquipment();
    const items = availableItems.length > 0 ? availableItems : availableList;

    if (item && item.status === 'AVAILABLE') {
      setSelectedEquipment(item);
      setAddItemQty(1);
      setRequestTitle(`ยืม ${item.name}`);
      setCart([{ equipment: item, quantity: 1 }]);
    } else if (items.length > 0) {
      setSelectedEquipment(items[0]);
      setAddItemQty(1);
      setRequestTitle('');
      setCart([]);
    } else {
      setSelectedEquipment(null);
      setAddItemQty(1);
      setRequestTitle('');
      setCart([]);
    }
    setIsModalOpen(true);
  };

  // Quick add equipment to cart directly from table
  const handleQuickAdd = (item: EquipmentData) => {
    setError(null);
    const isDurable = item.item_type === 'ครุภัณฑ์';
    const existingIndex = cart.findIndex((it) => it.equipment.id === item.id);

    if (existingIndex >= 0) {
      if (isDurable) {
        setError(`ครุภัณฑ์ "${item.name}" อยู่ในรายการแล้ว (ครุภัณฑ์จำกัด 1 ID = 1 ชิ้น)`);
        return;
      }
      const newCart = [...cart];
      const newQty = newCart[existingIndex].quantity + 1;
      if (newQty > item.available) {
        setError(`ไม่สามารถเพิ่มได้เกินจำนวนคงเหลือ (คงเหลือ ${item.available} ${item.unit})`);
        return;
      }
      newCart[existingIndex].quantity = newQty;
      setCart(newCart);
    } else {
      if (item.available <= 0) {
        setError(`อุปกรณ์ "${item.name}" หมด ไม่สามารถเลือกได้`);
        return;
      }
      setCart([...cart, { equipment: item, quantity: 1 }]);
    }
  };

  // Filtered available list for modal selection table
  const filteredModalList = availableList.filter((item) => {
    if (modalFilterType === 'ครุภัณฑ์' && item.item_type !== 'ครุภัณฑ์') return false;
    if (modalFilterType === 'เบิกจ่าย' && item.item_type !== 'เบิกจ่าย') return false;
    if (modalSearch.trim()) {
      const q = modalSearch.toLowerCase();
      const matchName = (item.name || '').toLowerCase().includes(q);
      const matchCode = (item.code || '').toLowerCase().includes(q);
      const matchCat = (item.category || '').toLowerCase().includes(q);
      const matchLoc = (item.location || '').toLowerCase().includes(q);
      return matchName || matchCode || matchCat || matchLoc;
    }
    return true;
  });

  const durableCount = availableList.filter((it) => it.item_type === 'ครุภัณฑ์').length;
  const consumableCount = availableList.filter((it) => it.item_type === 'เบิกจ่าย').length;

  // Add equipment to cart (รถเข็น Shopee style)
  const handleAddToCart = () => {
    if (!selectedEquipment) return;
    setError(null);

    const isDurable = selectedEquipment.item_type === 'ครุภัณฑ์';
    const existingIndex = cart.findIndex((it) => it.equipment.id === selectedEquipment.id);

    if (existingIndex >= 0) {
      if (isDurable) {
        setError(`ครุภัณฑ์ "${selectedEquipment.name}" อยู่ในรายการแล้ว (ครุภัณฑ์จำกัด 1 เครื่อง/ชิ้น ต่อรหัส)`);
        return;
      }
      const newCart = [...cart];
      const newQty = newCart[existingIndex].quantity + addItemQty;
      if (newQty > selectedEquipment.available) {
        setError(`ไม่สามารถเพิ่มได้เกินจำนวนคงเหลือ (คงเหลือ ${selectedEquipment.available} ${selectedEquipment.unit})`);
        return;
      }
      newCart[existingIndex].quantity = newQty;
      setCart(newCart);
    } else {
      const qtyToAdd = isDurable ? 1 : Math.min(addItemQty, selectedEquipment.available);
      setCart([...cart, { equipment: selectedEquipment, quantity: qtyToAdd }]);
    }

    setAddItemQty(1);
  };

  // Update quantity in cart
  const handleUpdateCartQty = (equipmentId?: number, delta: number = 0) => {
    if (!equipmentId) return;
    setCart((prev) => prev.map((it) => {
      if (it.equipment.id !== equipmentId) return it;
      if (it.equipment.item_type === 'ครุภัณฑ์') return it;
      const newQty = it.quantity + delta;
      if (newQty < 1) return it;
      if (newQty > it.equipment.available) return it;
      return { ...it, quantity: newQty };
    }));
  };

  // Remove item from cart
  const handleRemoveFromCart = (equipmentId?: number) => {
    if (!equipmentId) return;
    setCart((prev) => prev.filter((it) => it.equipment.id !== equipmentId));
  };

  // Submit borrow request
  const handleSubmitBorrow = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!requestTitle.trim()) {
      setError('กรุณาระบุชื่อรายการยืม/เบิก');
      return;
    }

    if (cart.length === 0) {
      setError('กรุณาเลือกอุปกรณ์และกด "+ เพิ่มลงรายการ" อย่างน้อย 1 รายการ');
      return;
    }

    if (!purpose.trim()) {
      setError('กรุณาระบุวัตถุประสงค์ในการยืมอุปกรณ์');
      return;
    }

    if (!borrowDate || !returnDate || !purpose.trim()) {
      setError('กรุณากรอกข้อมูลวันที่และวัตถุประสงค์ให้ครบถ้วน');
      return;
    }

    if (new Date(returnDate) < new Date(borrowDate)) {
      setError('วันที่กำหนดส่งคืนต้องไม่ก่อนวันที่รับอุปกรณ์');
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/borrow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: requestTitle.trim(),
          items: cart.map((it) => ({
            equipment_id: it.equipment.id,
            quantity: it.quantity,
          })),
          borrow_date: borrowTime ? `${borrowDate} ${borrowTime}` : borrowDate,
          return_date: returnDate,
          purpose: purpose.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถส่งคำขอยืมได้');

      setSuccessMessage(`ยื่นคำขอยืม "${requestTitle.trim()}" สำเร็จเรียบร้อย (${cart.length} ชนิด รวม ${totalCartUnits} ชิ้น)`);
      setIsModalOpen(false);
      setRequestTitle('');
      setCart([]);
      setPurpose('');
      fetchRequests();
      fetchAvailableEquipment();

      setTimeout(() => {
        setSuccessMessage(null);
      }, 5000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const isRequestOwner = (req: BorrowRequestRecord) => {
    if (!currentUser) return true;
    return (
      Number(currentUser.id) === Number(req.user_id) ||
      (currentUser.student_id && currentUser.student_id === req.user_student_id)
    );
  };

  const openRescheduleConfirmModal = (req: BorrowRequestRecord) => {
    const srcBorrow = (req.proposed_borrow_date || req.borrow_date || '').trim();
    const bParts = srcBorrow.split(/\s+/);
    setCounterBorrowDate(bParts[0] || '');
    setCounterBorrowTime(bParts[1] || '');

    const srcReturn = (req.proposed_return_date || req.return_date || '').trim();
    const rParts = srcReturn.split(/\s+/);
    setCounterReturnDate(rParts[0] || '');
    setCounterReturnTime(rParts[1] || '');

    setCounterUserNote('');
    setIsCounterMode(false);
    setRescheduleTarget(req);
  };

  const handleRespondSchedule = async (decision: 'ACCEPT' | 'COUNTER' | 'CANCEL') => {
    if (!rescheduleTarget) return;
    if (decision === 'CANCEL' && !confirm('คุณต้องการยกเลิกคำขอยืมรายการนี้ใช่หรือไม่?')) {
      return;
    }

    const composedCounterBorrow = counterBorrowTime
      ? `${counterBorrowDate} ${counterBorrowTime}`
      : counterBorrowDate;
    const composedCounterReturn = counterReturnTime
      ? `${counterReturnDate} ${counterReturnTime}`
      : counterReturnDate;

    if (decision === 'COUNTER') {
      if (!counterBorrowDate || !counterReturnDate) {
        alert('กรุณาระบุวันที่นัดรับและวันที่ส่งคืนที่คุณสะดวก');
        return;
      }
      if (new Date(counterReturnDate) < new Date(counterBorrowDate)) {
        alert('วันที่กำหนดส่งคืนต้องไม่ก่อนวันที่นัดรับอุปกรณ์');
        return;
      }
    }

    setRespondingSchedule(true);
    try {
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESPOND_SCHEDULE',
          request_id: rescheduleTarget.id,
          decision,
          counter_borrow_date: composedCounterBorrow,
          counter_return_date: composedCounterReturn,
          user_note: counterUserNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถส่งคำตอบรับได้');

      setSuccessMessage(data.message || 'บันทึกการตอบรับเวลานัดหมายเรียบร้อยแล้ว');
      setRescheduleTarget(null);
      fetchRequests();
      fetchAvailableEquipment();
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setRespondingSchedule(false);
    }
  };

  const handleConfirmDeleteRejected = async () => {
    if (!deleteTarget) return;
    setDeletingRequest(true);
    try {
      const res = await fetch(`/api/borrow?id=${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถลบรายการได้');

      setSuccessMessage(`ลบรายการ "${deleteTarget.title || deleteTarget.request_no}" เรียบร้อยแล้ว`);
      setDeleteTarget(null);
      fetchRequests();
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setDeletingRequest(false);
    }
  };

  const pendingOwnerReschedules = requestsList.filter(
    (r) => r.status === 'PENDING' && r.reschedule_status === 'PENDING_USER' && isRequestOwner(r)
  );

  const renderStatusBadge = (
    status: string,
    prepStatus?: string,
    rescheduleStatus?: string,
    owner?: boolean
  ) => {
    switch (status) {
      case 'PENDING':
        if (rescheduleStatus === 'PENDING_USER') {
          return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-blue-700 border border-blue-300">
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              {owner ? 'รอคุณยืนยันเวลาใหม่' : 'รอผู้ยืมยืนยันเวลาใหม่'}
            </span>
          );
        }
        if (rescheduleStatus === 'USER_COUNTERED') {
          return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200">
              <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
              ส่งเวลาใหม่ให้เจ้าหน้าที่แล้ว
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            รออนุมัติ
          </span>
        );
      case 'APPROVED':
        if (prepStatus === 'READY') {
          return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              จัดเตรียมครบแล้ว (พร้อมรับ)
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            อนุมัติแล้ว
          </span>
        );
      case 'BORROWED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
            กำลังยืม
          </span>
        );
      case 'RETURNED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
            <span className="w-2 h-2 rounded-full bg-slate-400" />
            คืนสำเร็จแล้ว
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            ปฏิเสธ
          </span>
        );
      case 'OVERDUE':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-300">
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
            เกินกำหนดส่งคืน
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Title (ตามภาพ Mockup: รายการยืม/เบิกอุปกรณ์) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            รายการยืม/เบิกอุปกรณ์
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            ค้นหาและเลือกอุปกรณ์ในห้องปฏิบัติการ FabLab เพื่อทำรายการยืม-เบิกล่วงหน้า
          </p>
        </div>
      </div>

      {/* Success Notification Banner */}
      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-3 shadow-xs animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* แจ้งเตือนเมื่อ Admin ส่งคำขอเปลี่ยนวัน-เวลานัดรับหรือส่งคืนกลับมาหาเจ้าของรายการ */}
      {pendingOwnerReschedules.length > 0 && (
        <div className="p-4 rounded-2xl bg-blue-50 border-2 border-blue-300 text-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-in fade-in">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-black text-blue-950">
                เจ้าหน้าที่ขอปรับเปลี่ยนวัน-เวลานัดรับ/คืนอุปกรณ์ ({pendingOwnerReschedules.length} รายการ)
              </p>
              <p className="text-xs text-blue-700 font-medium mt-0.5">
                กรุณาตรวจสอบวัน-เวลาใหม่ที่เจ้าหน้าที่เสนอ และกดยืนยันเพื่อให้คำขอได้รับการอนุมัติทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openRescheduleConfirmModal(pendingOwnerReschedules[0])}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm transition-all cursor-pointer shrink-0"
          >
            ตรวจสอบ & ยืนยันเวลาใหม่
          </button>
        </div>
      )}

      {/* 2. Search & Action Row (ตรงตามภาพ Mockup) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Search Bar with filter icon */}
        <div className="relative flex-1 max-w-lg">
          <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="ค้นหาชื่อรายการ, เลขที่คำขอ, หรือชื่ออุปกรณ์..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-10 py-3 bg-white border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent shadow-xs transition-all"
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

        {/* ปุ่ม: + สร้างรายการยืม/เบิก (ปุ่มสีน้ำเงินตามภาพ) */}
        <button
          type="button"
          onClick={() => handleOpenBorrowModal()}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-black shadow-md shadow-blue-500/25 transition-all cursor-pointer shrink-0"
        >
          <PlusCircle className="w-5 h-5 stroke-[2.5]" />
          <span>สร้างรายการยืม/เบิก</span>
        </button>
      </div>

      {/* 3. Table Container (การ์ดขาวขอบมน แสดงชื่อรายการยืม/เบิก) */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-slate-700 bg-slate-50/50">
                <th className="px-8 py-5">ชื่อรายการ</th>
                <th className="px-6 py-5">อุปกรณ์ในรายการ</th>
                <th className="px-6 py-5">วัน-เวลานัดรับ</th>
                <th className="px-6 py-5">กำหนดส่งคืน</th>
                <th className="px-6 py-5 text-center">สถานะ</th>
                <th className="px-8 py-5 text-right">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              {loading && requestsList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400 font-medium text-xs">
                    <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    <span>กำลังโหลดรายการยืม/เบิก...</span>
                  </td>
                </tr>
              ) : requestsList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-20 text-center text-slate-400 font-medium">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3 shadow-inner">
                        <Package className="w-8 h-8" />
                      </div>
                      <p className="text-base font-extrabold text-slate-700">ยังไม่มีรายการ</p>
                      <p className="text-xs text-slate-400 font-medium mt-1">
                        {search.trim() ? 'ไม่พบรายการยืม/เบิกตามคำค้นหา' : 'ยังไม่มีประวัติการยื่นคำขอยืม/เบิกอุปกรณ์ในระบบ กดปุ่ม "+ สร้างรายการยืม/เบิก" เพื่อเริ่มต้น'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                requestsList.map((req) => {
                  let parsedItems: BorrowRequestItemDetail[] = [];
                  if (req.items_json) {
                    try {
                      const p = JSON.parse(req.items_json);
                      if (Array.isArray(p)) parsedItems = p;
                    } catch {
                      // ignore parse error
                    }
                  }

                  return (
                    <tr 
                      key={req.id} 
                      onClick={() => setSelectedRequest(req)}
                      className="transition-colors group hover:bg-blue-50/40 cursor-pointer"
                    >
                      {/* ชื่อรายการ */}
                      <td className="px-8 py-4.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-slate-900 text-sm sm:text-base group-hover:text-blue-600 transition-colors">
                              {req.title || req.equipment_name || 'รายการยืม/เบิกอุปกรณ์'}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold font-mono bg-slate-100 text-slate-600 border border-slate-200">
                              {req.request_no}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="truncate max-w-xs sm:max-w-md" title={req.purpose}>
                              วัตถุประสงค์: {req.purpose}
                            </span>
                          </div>
                          {req.user_name && (
                            <p className="text-[11px] text-slate-400 font-medium">
                              ผู้ยืม: {req.user_name} ({req.user_student_id})
                            </p>
                          )}
                        </div>
                      </td>

                      {/* อุปกรณ์ในรายการ */}
                      <td className="px-6 py-4.5">
                        {parsedItems.length > 0 ? (
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5 max-w-md">
                              {parsedItems.slice(0, 3).map((it, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700"
                                >
                                  <span className="truncate max-w-[130px]">{it.name}</span>
                                  <span className="text-blue-600 font-extrabold">x{it.quantity}</span>
                                  <span className="text-[10px] text-slate-400">{it.unit || 'ชิ้น'}</span>
                                </span>
                              ))}
                              {parsedItems.length > 3 && (
                                <span className="px-2 py-1 rounded-lg text-xs font-black bg-blue-50 text-blue-600 border border-blue-200">
                                  +{parsedItems.length - 3} รายการ
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-bold text-slate-400">
                              รวม {parsedItems.length} ชนิด (ทั้งหมด {req.quantity} ชิ้น)
                            </p>
                          </div>
                        ) : (
                          <div className="text-xs font-bold text-slate-700">
                            <span>{req.equipment_name}</span>
                            <span className="text-blue-600 ml-1 font-extrabold">({req.quantity} ชิ้น)</span>
                          </div>
                        )}
                      </td>

                      {/* วัน-เวลานัดรับ */}
                      <td className="px-6 py-4.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                            <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span className={req.reschedule_status === 'PENDING_USER' ? 'line-through text-slate-400' : ''}>
                              {req.borrow_date || '-'}
                            </span>
                          </div>
                          {req.reschedule_status === 'PENDING_USER' && req.proposed_borrow_date && (
                            <p className="text-[11px] font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 inline-block">
                              เวลาใหม่: {req.proposed_borrow_date}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* กำหนดส่งคืน */}
                      <td className="px-6 py-4.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                            <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span className={req.reschedule_status === 'PENDING_USER' ? 'line-through text-slate-400' : ''}>
                              {req.return_date || '-'}
                            </span>
                          </div>
                          {req.reschedule_status === 'PENDING_USER' && req.proposed_return_date && (
                            <p className="text-[11px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200 inline-block">
                              คืนใหม่: {req.proposed_return_date}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* สถานะ */}
                      <td className="px-6 py-4.5 text-center">
                        {renderStatusBadge(
                          req.status,
                          req.prep_status,
                          req.reschedule_status,
                          isRequestOwner(req)
                        )}
                      </td>

                      {/* รายละเอียด */}
                      <td className="px-8 py-4.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {req.status === 'PENDING' &&
                            req.reschedule_status === 'PENDING_USER' &&
                            isRequestOwner(req) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openRescheduleConfirmModal(req);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm transition-all cursor-pointer"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>ยืนยันเวลาใหม่</span>
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedRequest(req);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-blue-300 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>ดูข้อมูล</span>
                          </button>

                          {req.status === 'REJECTED' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget(req);
                              }}
                              title="ลบรายการที่ไม่อนุมัติ"
                              className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 active:scale-95 transition-all cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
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

      {/* 4. MODAL: แสดงรายละเอียดคำขอยืม/เบิกอุปกรณ์ (เมื่อคลิกที่แถวหรือปุ่มดูข้อมูล) */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Header Gradient */}
            <div className="h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 shrink-0" />
            
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-lg font-black text-slate-900">
                    {selectedRequest.title || selectedRequest.equipment_name || 'รายละเอียดคำขอยืม/เบิก'}
                  </h3>
                  {renderStatusBadge(
                    selectedRequest.status,
                    selectedRequest.prep_status,
                    selectedRequest.reschedule_status,
                    isRequestOwner(selectedRequest)
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-600">
                    {selectedRequest.request_no}
                  </span>
                  <span>•</span>
                  <span>ยื่นคำขอเมื่อ {new Date(selectedRequest.created_at).toLocaleDateString('th-TH', { dateStyle: 'medium' })}</span>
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

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-700">
              {/* ข้อมูลวันเวลานัดรับ และ กำหนดส่งคืน */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-100 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-slate-500">วัน-เวลานัดรับอุปกรณ์</span>
                    <p className="text-sm font-extrabold text-blue-900">{selectedRequest.borrow_date || '-'}</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-indigo-50/50 border border-indigo-100 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-slate-500">วันที่กำหนดส่งคืน</span>
                    <p className="text-sm font-extrabold text-indigo-900">{selectedRequest.return_date || '-'}</p>
                  </div>
                </div>
              </div>

              {/* ข้อมูลผู้ยืม & วัตถุประสงค์ */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between text-xs border-b border-slate-200/60 pb-2">
                  <span className="font-bold text-slate-500">ผู้ยื่นคำขอ:</span>
                  <span className="font-extrabold text-slate-900">
                    {selectedRequest.user_name} ({selectedRequest.user_student_id})
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500 block mb-1">วัตถุประสงค์การยืม:</span>
                  <p className="text-xs text-slate-800 bg-white p-3 rounded-xl border border-slate-200">
                    {selectedRequest.purpose}
                  </p>
                </div>
                {selectedRequest.admin_note && (
                  <div className="pt-2">
                    <span className="font-bold text-amber-700 block mb-1">บันทึกจากเจ้าหน้าที่:</span>
                    <p className="text-xs text-amber-900 bg-amber-50 p-2.5 rounded-xl border border-amber-200 font-medium">
                      {selectedRequest.admin_note}
                    </p>
                  </div>
                )}
              </div>

              {/* รายการอุปกรณ์ที่ยืม */}
              <div>
                <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider mb-2.5 flex items-center justify-between">
                  <span>รายการอุปกรณ์ ({selectedRequest.quantity} ชิ้น)</span>
                </h4>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                  {(() => {
                    let items: BorrowRequestItemDetail[] = [];
                    if (selectedRequest.items_json) {
                      try {
                        const p = JSON.parse(selectedRequest.items_json);
                        if (Array.isArray(p)) items = p;
                      } catch {}
                    }

                    if (items.length === 0) {
                      return (
                        <div className="p-3 text-xs text-slate-600 font-bold flex items-center justify-between">
                          <span>{selectedRequest.equipment_name}</span>
                          <span className="text-blue-600 font-extrabold">{selectedRequest.quantity} ชิ้น</span>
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
                        <div className="text-right">
                          <span className="text-xs font-black text-blue-600">
                            {it.quantity} {it.unit || 'ชิ้น'}
                          </span>
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <div>
                {selectedRequest.status === 'PENDING' &&
                  selectedRequest.reschedule_status === 'PENDING_USER' &&
                  isRequestOwner(selectedRequest) && (
                    <button
                      type="button"
                      onClick={() => {
                        const reqToConfirm = selectedRequest;
                        setSelectedRequest(null);
                        openRescheduleConfirmModal(reqToConfirm);
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm transition-all cursor-pointer"
                    >
                      ตรวจสอบ & ยืนยันเวลานัดใหม่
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

      {/* 4.5 MODAL: เจ้าของรายการตรวจสอบและยืนยันเวลานัดรับ-ส่งคืนใหม่ที่ Admin เสนอมา */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
          <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden my-auto">
            <div className="h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500" />

            <div className="p-6 max-h-[92vh] overflow-y-auto space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center shrink-0">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      ยืนยันการปรับเปลี่ยนวัน-เวลานัดรับและส่งคืน
                    </h3>
                    <p className="text-xs text-slate-500 font-semibold mt-0.5">
                      รายการ: <span className="text-slate-900 font-extrabold">{rescheduleTarget.title || rescheduleTarget.request_no}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* ข้อความจาก Admin */}
              {(rescheduleTarget.reschedule_note || rescheduleTarget.admin_note) && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <span className="font-black text-amber-800 block">
                    ข้อความจากเจ้าหน้าที่ดูแลห้องปฏิบัติการ:
                  </span>
                  <p className="font-semibold">
                    {rescheduleTarget.reschedule_note || rescheduleTarget.admin_note}
                  </p>
                </div>
              )}

              {/* เปรียบเทียบวัน-เวลาเดิม vs วัน-เวลาใหม่ที่ Admin เสนอ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                    วัน-เวลาเดิมที่คุณขอไว้
                  </span>
                  <p className="text-slate-600 font-bold">
                    นัดรับ: <span className="line-through">{rescheduleTarget.borrow_date || '-'}</span>
                  </p>
                  <p className="text-slate-600 font-bold">
                    ส่งคืน: <span className="line-through">{rescheduleTarget.return_date || '-'}</span>
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-blue-50 border-2 border-blue-300 space-y-1.5">
                  <span className="text-[11px] font-black text-blue-700 uppercase tracking-wider block">
                    วัน-เวลาใหม่ที่เจ้าหน้าที่เสนอ
                  </span>
                  <p className="text-blue-950 font-black">
                    นัดรับ: {rescheduleTarget.proposed_borrow_date || rescheduleTarget.borrow_date}
                  </p>
                  <p className="text-indigo-950 font-black">
                    ส่งคืน: {rescheduleTarget.proposed_return_date || rescheduleTarget.return_date}
                  </p>
                </div>
              </div>

              {/* กรณี User ไม่สะดวกในเวลาที่ Admin เสนอ สามารถกดเสนอเวลาอื่นกลับไปหา Admin ได้ */}
              {isCounterMode && (
                <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-3 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-purple-900">
                      ระบุวัน-เวลาที่คุณสะดวกเพื่อส่งกลับให้เจ้าหน้าที่พิจารณา:
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsCounterMode(false)}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                    >
                      ซ่อน
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        วันที่สะดวกรับอุปกรณ์
                      </label>
                      <input
                        type="date"
                        value={counterBorrowDate}
                        onChange={(e) => setCounterBorrowDate(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        เวลาสะดวกรับอุปกรณ์
                      </label>
                      <input
                        type="time"
                        value={counterBorrowTime}
                        onChange={(e) => setCounterBorrowTime(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        วันที่สะดวกส่งคืน
                      </label>
                      <input
                        type="date"
                        value={counterReturnDate}
                        onChange={(e) => setCounterReturnDate(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        เวลาสะดวกส่งคืน (ถ้ามี)
                      </label>
                      <input
                        type="time"
                        value={counterReturnTime}
                        onChange={(e) => setCounterReturnTime(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      ข้อความเพิ่มเติมถึงเจ้าหน้าที่:
                    </label>
                    <input
                      type="text"
                      value={counterUserNote}
                      onChange={(e) => setCounterUserNote(e.target.value)}
                      placeholder="เช่น ขอเป็นวันพรุ่งนี้เวลา 10:30 น. แทนได้ไหมครับ..."
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={respondingSchedule}
                      onClick={() => handleRespondSchedule('COUNTER')}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
                    >
                      {respondingSchedule ? 'กำลังส่ง...' : 'ส่งข้อเสนอเวลาใหม่ให้เจ้าหน้าที่'}
                    </button>
                  </div>
                </div>
              )}

              {/* ปุ่มตัดสินใจของเจ้าของรายการ */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={respondingSchedule}
                  onClick={() => handleRespondSchedule('CANCEL')}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-all cursor-pointer"
                >
                  ยกเลิกคำขอยืมนี้
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {!isCounterMode && (
                    <button
                      type="button"
                      disabled={respondingSchedule}
                      onClick={() => setIsCounterMode(true)}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                    >
                      ขอเสนอเวลาอื่นกลับ
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={respondingSchedule}
                    onClick={() => handleRespondSchedule('ACCEPT')}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {respondingSchedule ? 'กำลังยืนยัน...' : 'ยืนยันตกลงตามเวลานัดใหม่'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4.8 MODAL: ยืนยันการลบรายการที่ไม่อนุมัติกลางจอ */}
      {deleteTarget && (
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
                    <h3 className="text-lg font-black text-slate-900">ยืนยันการลบรายการ</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      ต้องการลบรายการคำขอที่ไม่อนุมัตินี้ออกจากระบบใช่หรือไม่
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">ชื่อรายการ:</span>
                  <span className="font-extrabold text-slate-900 text-right">
                    {deleteTarget.title || deleteTarget.request_no}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-bold">รหัสคำขอ:</span>
                  <span className="font-mono font-bold text-slate-700">{deleteTarget.request_no}</span>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deletingRequest}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteRejected}
                  disabled={deletingRequest}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md shadow-rose-500/25 transition-all cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{deletingRequest ? 'กำลังลบ...' : 'ยืนยันการลบ'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL: แสดงรายละเอียดอุปกรณ์ (ถ้ามี) */}
      <EquipmentDetailModal
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        equipment={detailItem}
        onBorrow={(item) => {
          setDetailItem(null);
          handleOpenBorrowModal(item);
        }}
      />

      {/* 5. MODAL: สร้างรายการยืม/เบิกอุปกรณ์ (แยก 2 ฝั่ง: ฝั่งซ้ายตารางเลือกอุปกรณ์ / ฝั่งขวาชื่อรายการและรถเข็น) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-900/60 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
          <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-[96vw] xl:max-w-[1440px] 2xl:max-w-[1600px] max-h-[95vh] flex flex-col overflow-hidden my-auto">
            
            {/* Header Gradient */}
            <div className="h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 shrink-0" />

            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200/80 flex items-center justify-center shadow-xs">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <span>ยื่นคำขอยืม/เบิกอุปกรณ์</span>
                    <span className="text-[10px] sm:text-xs font-black px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700">
                      ยืมได้หลายชิ้น (Cart)
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    ฝั่งซ้าย: ตารางเลือกอุปกรณ์และจำนวน • ฝั่งขวา: ระบุชื่อรายการ ตรวจสอบรถเข็น และยืนยัน
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitBorrow} className="p-5 sm:p-6 overflow-y-auto flex-1">
              {error && (
                <div className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2.5 shadow-2xs">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Grid 2 ฝั่ง: ฝั่งซ้ายตารางเลือกอุปกรณ์ (7 cols) / ฝั่งขวาฟอร์มคำขอและรถเข็น (5 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* ===================== ฝั่งที่ 1: ตารางเลือกอุปกรณ์ (Left Column - 7 Cols) ===================== */}
                <div className="lg:col-span-7 space-y-3.5 bg-slate-50/60 p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-2xs">
                  
                  {/* หัวข้อ + แท็บแยกประเภท ครุภัณฑ์ / เบิกจ่าย ชัดเจน */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200/80 pb-3">
                    <div>
                      <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                        <Package className="w-4 h-4 text-blue-600" />
                        <span>เลือกอุปกรณ์ที่ต้องการยืม/เบิก</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 font-medium">
                        คลิกปุ่ม <strong className="text-blue-600 font-bold">+ เลือก</strong> ในแถวเพื่อเพิ่มอุปกรณ์เข้าในรายการ
                      </p>
                    </div>

                    {/* Filter Tabs: ทั้งหมด / ครุภัณฑ์ / เบิกจ่าย */}
                    <div className="inline-flex items-center bg-white p-1 rounded-xl border border-slate-200/90 shadow-2xs gap-1">
                      <button
                        type="button"
                        onClick={() => setModalFilterType('ALL')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                          modalFilterType === 'ALL'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        }`}
                      >
                        ทั้งหมด ({availableList.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalFilterType('ครุภัณฑ์')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                          modalFilterType === 'ครุภัณฑ์'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-indigo-700 hover:bg-indigo-50'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>ครุภัณฑ์ ({durableCount})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalFilterType('เบิกจ่าย')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                          modalFilterType === 'เบิกจ่าย'
                            ? 'bg-sky-600 text-white shadow-xs'
                            : 'text-sky-700 hover:bg-sky-50'
                        }`}
                      >
                        <Boxes className="w-3.5 h-3.5" />
                        <span>เบิกจ่าย ({consumableCount})</span>
                      </button>
                    </div>
                  </div>

                  {/* ช่องค้นหาอุปกรณ์ในตาราง */}
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="ค้นหาชื่ออุปกรณ์, รหัส, หมวดหมู่ หรือสถานที่จัดเก็บ..."
                      value={modalSearch}
                      onChange={(e) => setModalSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-2xs placeholder:font-normal placeholder:text-slate-400"
                    />
                  </div>

                  {/* ตารางเลือกอุปกรณ์ (มีคอลัมน์ชื่ออุปกรณ์ และปุ่มเลือก) */}
                  <div className="border border-slate-200/90 rounded-2xl bg-white overflow-hidden shadow-2xs">
                    <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50/90 text-[11px] font-black text-slate-500 uppercase tracking-wider sticky top-0 z-10 border-b border-slate-200/80 backdrop-blur-xs">
                          <tr>
                            <th className="py-3 px-4">ชื่ออุปกรณ์</th>
                            <th className="py-3 px-4 text-center">ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {filteredModalList.length === 0 ? (
                            <tr>
                              <td colSpan={2} className="py-12 text-center text-slate-400">
                                <Package className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                <p className="font-bold text-xs text-slate-600">ไม่พบอุปกรณ์ที่ตรงตามเงื่อนไข</p>
                                <p className="text-[11px] text-slate-400 mt-0.5">ลองเปลี่ยนคำค้นหา หรือสลับแท็บประเภทอุปกรณ์</p>
                              </td>
                            </tr>
                          ) : (
                            filteredModalList.map((item) => {
                              const isDurable = item.item_type === 'ครุภัณฑ์';
                              const cartItem = cart.find((c) => c.equipment.id === item.id);
                              const isMaxReached = isDurable ? Boolean(cartItem) : (cartItem ? cartItem.quantity >= item.available : false);

                              return (
                                <tr
                                  key={item.id}
                                  className={`hover:bg-slate-50/80 transition-colors ${
                                    cartItem ? 'bg-blue-50/20' : ''
                                  }`}
                                >
                                  {/* 1. ชื่ออุปกรณ์ (พร้อมรหัส, หมวดหมู่ และคงเหลือ) */}
                                  <td className="py-3.5 px-4">
                                    <div className="flex items-center gap-3.5">
                                      <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                                        {item.image_url ? (
                                          <img
                                            src={item.image_url}
                                            alt={item.name}
                                            className="w-full h-full object-cover"
                                          />
                                        ) : (
                                          <Package className="w-5 h-5 text-slate-400" />
                                        )}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <p className="font-bold text-xs sm:text-sm text-slate-900 truncate" title={item.name}>
                                            {item.name}
                                          </p>
                                          {item.category && (
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                                              {item.category}
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-[11px] text-slate-500 font-medium flex items-center gap-2 mt-1 flex-wrap">
                                          <span className="font-mono text-slate-700 font-bold bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                            {item.code}
                                          </span>
                                          <span>•</span>
                                          <span className="text-emerald-600 font-extrabold flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                                            คงเหลือ: {item.available} {item.unit}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  </td>

                                  {/* 2. ACTIONS */}
                                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                    {isDurable ? (
                                      cartItem ? (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold shadow-2xs">
                                          <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
                                          <span>เลือกแล้ว</span>
                                        </span>
                                      ) : item.available <= 0 ? (
                                        <span className="text-xs font-bold text-slate-400">ถูกยืมแล้ว</span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => handleQuickAdd(item)}
                                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-xs hover:scale-105 active:scale-95 transition-all cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                          <span>+ เลือก</span>
                                        </button>
                                      )
                                    ) : (
                                      cartItem ? (
                                        <div className="inline-flex items-center gap-1.5 bg-sky-50 px-2.5 py-1 rounded-xl border border-sky-200">
                                          <span className="text-xs font-black text-sky-700">
                                            ในรายการ {cartItem.quantity}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => handleQuickAdd(item)}
                                            disabled={isMaxReached}
                                            title="เพิ่มจำนวน"
                                            className="w-5 h-5 flex items-center justify-center rounded-md bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-30 cursor-pointer shadow-2xs transition-all"
                                          >
                                            <Plus className="w-3 h-3" />
                                          </button>
                                        </div>
                                      ) : item.available <= 0 ? (
                                        <span className="text-xs font-bold text-slate-400">หมด</span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => handleQuickAdd(item)}
                                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs hover:scale-105 active:scale-95 transition-all cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                          <span>+ เลือก</span>
                                        </button>
                                      )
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
                </div>

                {/* ===================== ฝั่งที่ 2: ชื่อรายการและหน้ารถเข็น (Right Column - 5 Cols) ===================== */}
                <div className="lg:col-span-5 space-y-4 bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs flex flex-col justify-between">
                  <div className="space-y-4">
                    
                    {/* 2.1 ชื่อรายการ (ย้ายมาฝั่งขวาตามคำขอของผู้ใช้) */}
                    <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 shadow-2xs space-y-1.5">
                      <label className="block text-xs font-black text-slate-800 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-blue-600" />
                          <span>ชื่อรายการยืม/เบิก</span>
                          <span className="text-red-500">*</span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-normal">เช่น โครงงาน IoT, แลปหุ่นยนต์</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="ระบุชื่อชุดรายการ เช่น ยืมชุดอุปกรณ์ทำโครงงาน IoT..."
                        value={requestTitle}
                        onChange={(e) => setRequestTitle(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-2xs placeholder:font-normal placeholder:text-slate-400"
                      />
                    </div>

                    {/* 2.2 หัวข้อและจำนวนของอุปกรณ์ในรถเข็น */}
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
                        <ShoppingCart className="w-4 h-4 text-blue-600" />
                        <span>อุปกรณ์ในคำขอ (รถเข็น)</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-800">
                          {cart.length} รายการ ({totalCartUnits} ชิ้น)
                        </span>
                      </h4>
                      {cart.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setCart([])}
                          className="text-xs font-bold text-rose-500 hover:text-rose-700 cursor-pointer"
                        >
                          ล้างรายการ
                        </button>
                      )}
                    </div>

                    {/* รายการอุปกรณ์ในรถเข็น (Shopee Cart) */}
                    <div className="space-y-2">
                      {cart.length === 0 ? (
                        <div className="py-8 px-4 rounded-2xl border-2 border-dashed border-slate-200 text-center bg-slate-50/50">
                          <ShoppingCart className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                          <p className="text-xs font-bold text-slate-700">ยังไม่มีอุปกรณ์ในรายการนี้</p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            กดปุ่ม <strong>"+ เลือก"</strong> จากตารางฝั่งซ้าย เพื่อเพิ่มอุปกรณ์ลงในคำขอยืม
                          </p>
                        </div>
                      ) : (
                        <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                          {cart.map((item) => {
                            const isDurable = item.equipment.item_type === 'ครุภัณฑ์';
                            return (
                              <div
                                key={item.equipment.id}
                                className="p-3 bg-white rounded-xl border border-slate-200/90 flex items-center justify-between gap-3 shadow-2xs hover:border-blue-200 transition-colors"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                                    {item.equipment.image_url ? (
                                      <img
                                        src={item.equipment.image_url}
                                        alt={item.equipment.name}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <Package className="w-4 h-4 text-slate-400" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="font-extrabold text-xs text-slate-900 truncate">
                                        {item.equipment.name}
                                      </p>
                                      {isDurable ? (
                                        <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                          ครุภัณฑ์
                                        </span>
                                      ) : (
                                        <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-sky-50 text-sky-700 border border-sky-200">
                                          เบิกจ่าย
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[10px] text-slate-400 font-medium">
                                      รหัส: <span className="font-mono text-slate-600 font-bold">{item.equipment.code}</span> • คงเหลือ: {item.equipment.available} {item.equipment.unit}
                                    </p>
                                  </div>
                                </div>

                                {/* ฝั่งขวา: ปุ่มปรับจำนวน (ถ้าเป็นเบิกจ่าย) และปุ่มลบ */}
                                <div className="flex items-center gap-2.5 shrink-0">
                                  {isDurable ? (
                                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                                      1 {item.equipment.unit}
                                    </span>
                                  ) : (
                                    <div className="flex items-center bg-slate-50 rounded-lg border border-slate-200 p-0.5">
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateCartQty(item.equipment.id, -1)}
                                        disabled={item.quantity <= 1}
                                        className="w-6 h-6 flex items-center justify-center rounded text-slate-600 hover:bg-white disabled:opacity-25 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-7 text-center text-xs font-black text-slate-800">
                                        {item.quantity}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateCartQty(item.equipment.id, 1)}
                                        disabled={item.quantity >= item.equipment.available}
                                        className="w-6 h-6 flex items-center justify-center rounded text-slate-600 hover:bg-white disabled:opacity-25 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                      <span className="text-[10px] font-bold text-slate-400 pr-1">
                                        {item.equipment.unit}
                                      </span>
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleRemoveFromCart(item.equipment.id)}
                                    title="ลบออกจากรายการ"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 2.3 วันที่ต้องการรับ, เวลานัดรับอุปกรณ์ และ วันที่กำหนดส่งคืน */}
                    <div className="space-y-3 pt-3 border-t border-slate-100">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-blue-600" />
                            <span>วันที่ต้องการรับ <span className="text-red-500">*</span></span>
                          </label>
                          <input
                            type="date"
                            required
                            value={borrowDate}
                            onChange={(e) => setBorrowDate(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white shadow-2xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-blue-600" />
                            <span>เวลานัดรับอุปกรณ์ <span className="text-red-500">*</span></span>
                          </label>
                          <input
                            type="time"
                            required
                            value={borrowTime}
                            onChange={(e) => setBorrowTime(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white shadow-2xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                          <span>วันที่กำหนดส่งคืน <span className="text-red-500">*</span></span>
                        </label>
                        <input
                          type="date"
                          required
                          value={returnDate}
                          onChange={(e) => setReturnDate(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white shadow-2xs"
                        />
                      </div>

                      {/* 2.4 วัตถุประสงค์การยืม */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          วัตถุประสงค์การยืม / รายวิชา / โครงงาน <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          rows={2}
                          required
                          placeholder="เช่น ใช้ในการทดลองวิชา IoT, จัดทำโครงงานปริญญานิพนธ์..."
                          value={purpose}
                          onChange={(e) => setPurpose(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white resize-none shadow-2xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2.5 Footer Actions ยืนยันคำขอ */}
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3 mt-3">
                    <div className="text-xs text-slate-600 font-medium">
                      {cart.length > 0 ? (
                        <span>
                          รวม: <strong className="text-slate-900 font-black">{cart.length} รายการ</strong> ({totalCartUnits} ชิ้น)
                        </span>
                      ) : (
                        <span className="text-slate-400">ยังไม่มีรายการ</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsModalOpen(false)}
                        disabled={submitting}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="submit"
                        disabled={submitting || cart.length === 0}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-black shadow-md shadow-blue-500/25 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'กำลังส่งคำขอ...'
                            : cart.length > 0
                            ? `ยืนยันการยื่นคำขอ (${cart.length})`
                            : 'ยืนยันการยื่นคำขอยืม'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
