'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Search, RefreshCw, Plus, QrCode, Printer, 
  Edit3, Trash2, ChevronLeft, ChevronRight, 
  CheckCircle2, AlertCircle, Package, Scan, Eye,
  Sparkles, Layers, Clock, AlertTriangle, ShieldCheck,
  Check, ArrowRight, BarChart3, Wrench, X, Box, Boxes
} from 'lucide-react';
import EquipmentModal, { EquipmentData } from './EquipmentModal';
import EquipmentQRModal from './EquipmentQRModal';
import EquipmentDetailModal from './EquipmentDetailModal';

interface EnrichedEquipmentData extends EquipmentData {
  borrowed_qty?: number;
  damaged_qty?: number;
  lost_qty?: number;
  active_damage_count?: number;
  active_borrowers?: Array<{
    request_id: number;
    request_no: string;
    title: string;
    user_name: string;
    user_student_id: string;
    quantity: number;
    return_date: string;
  }>;
}

export default function EquipmentManagementView() {
  const [equipmentList, setEquipmentList] = useState<EnrichedEquipmentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedItemType, setSelectedItemType] = useState<'ALL' | 'ครุภัณฑ์' | 'เบิกจ่าย'>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({
    ALL: 0,
    AVAILABLE: 0,
    BORROWED: 0,
    DAMAGED: 0,
    LOST: 0,
    SUSPENDED: 0,
  });
  const [itemTypeCounts, setItemTypeCounts] = useState<Record<string, number>>({
    ALL: 0,
    ครุภัณฑ์: 0,
    เบิกจ่าย: 0,
  });
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipmentData | null>(null);

  // Detail Modal state
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<EquipmentData | null>(null);

  // QR Modal states
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [qrModalMode, setQRModalMode] = useState<'single' | 'all' | 'scan'>('single');
  const [selectedItemForQR, setSelectedItemForQR] = useState<EquipmentData | null>(null);

  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchEquipment = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: '8',
        search: search.trim(),
        status: selectedStatus,
        item_type: selectedItemType,
        t: String(Date.now()),
      });

      const res = await fetch(`/api/equipment?${params.toString()}`, { cache: 'no-store' });
      const data = await res.json();

      if (res.ok) {
        setEquipmentList(data.items || []);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.total || 0);
        if (data.statusCounts) setStatusCounts(data.statusCounts);
        if (data.itemTypeCounts) setItemTypeCounts(data.itemTypeCounts);
      }
    } catch {
      // Error handling
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, selectedStatus, selectedItemType]);

  useEffect(() => {
    fetchEquipment();
  }, [fetchEquipment]);

  // Handle Quick Status Change directly from table
  const handleQuickStatusChange = async (item: EnrichedEquipmentData, nextStatus: EquipmentData['status']) => {
    if (!item.id || nextStatus === item.status) return;
    setUpdatingId(item.id);
    try {
      const res = await fetch('/api/equipment', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'อัปเดตสถานะไม่สำเร็จ');

      setMessage({ text: `อัปเดตสถานะ "${item.name}" เรียบร้อยแล้ว`, type: 'success' });
      setTimeout(() => setMessage(null), 2500);
      fetchEquipment();
    } catch (err: any) {
      setMessage({ text: err.message, type: 'error' });
    } finally {
      setUpdatingId(null);
    }
  };

  // Handle Delete
  const handleDelete = async (item: EquipmentData) => {
    if (!confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบอุปกรณ์ "${item.name}" (รหัส: ${item.code})?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/equipment?id=${item.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ลบอุปกรณ์ไม่สำเร็จ');

      setMessage({ text: `ลบอุปกรณ์ "${item.name}" สำเร็จเรียบร้อย`, type: 'success' });
      setTimeout(() => setMessage(null), 3000);
      fetchEquipment();
    } catch (err: any) {
      setMessage({ text: err.message, type: 'error' });
    }
  };

  // Status Filter Pills definitions (ซิงค์ตัวเลขตามข้อมูลจริง)
  const statusPills = [
    { label: 'ทั้งหมด', value: 'ALL', count: statusCounts.ALL ?? totalCount },
    { label: 'พร้อมใช้งาน', value: 'AVAILABLE', color: 'bg-emerald-500', count: statusCounts.AVAILABLE ?? 0 },
    { label: 'ยืม', value: 'BORROWED', color: 'bg-blue-500', count: statusCounts.BORROWED ?? 0 },
    { label: 'ชำรุด', value: 'DAMAGED', color: 'bg-rose-500', count: statusCounts.DAMAGED ?? 0 },
    { label: 'สูญหาย', value: 'LOST', color: 'bg-slate-400', count: statusCounts.LOST ?? 0 },
    { label: 'ระงับการใช้งาน', value: 'SUSPENDED', color: 'bg-amber-500', count: statusCounts.SUSPENDED ?? 0 },
  ];

  const getStatusBadge = (status: EquipmentData['status']) => {
    switch (status) {
      case 'AVAILABLE':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            พร้อมใช้งาน
          </span>
        );
      case 'BORROWED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            ยืม
          </span>
        );
      case 'DAMAGED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            ชำรุด
          </span>
        );
      case 'LOST':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            สูญหาย
          </span>
        );
      case 'SUSPENDED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            ระงับการใช้งาน
          </span>
        );
      default:
        return null;
    }
  };

  const getCategoryColor = (cat: string) => {
    if (cat.includes('วัสดุ')) return 'bg-sky-50 text-sky-700 border-sky-200';
    if (cat.includes('เครื่องจักร')) return 'bg-purple-50 text-purple-700 border-purple-200';
    if (cat.includes('เครื่องมือ')) return 'bg-amber-50 text-amber-700 border-amber-200';
    if (cat.includes('อิเล็กทรอนิกส์')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="relative space-y-6 max-w-7xl mx-auto">
      {/* Background Soft Aura & Gradients (ให้บรรยากาศโมเดิร์น สวยงาม สบายตา) */}
      <div className="absolute -top-12 -left-12 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="absolute top-48 -right-12 w-96 h-96 bg-purple-400/10 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="absolute bottom-12 left-1/3 w-80 h-80 bg-emerald-400/10 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* 1. Header Actions (ตามภาพ Mockup + ดีไซน์พรีเมียม) */}
      <div className="bg-white/80 backdrop-blur-md rounded-3xl border border-slate-200/90 p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                การจัดการอุปกรณ์
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                ระบบจัดการสต็อก คลังอุปกรณ์ FabLab RMUTT และพิมพ์ป้าย QR Code
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* ปุ่ม: สแกน QR */}
          <button
            type="button"
            onClick={() => {
              setQRModalMode('scan');
              setIsQRModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all border border-slate-200 shadow-2xs hover:shadow-xs hover:border-slate-300 cursor-pointer"
          >
            <Scan className="w-4 h-4 text-purple-600" />
            <span>สแกน QR</span>
          </button>

          {/* ปุ่ม: ปริ้น QR PDF */}
          <button
            type="button"
            onClick={() => {
              setQRModalMode('all');
              setIsQRModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all border border-slate-200 shadow-2xs hover:shadow-xs hover:border-slate-300 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-blue-600" />
            <span>ปริ้น QR PDF</span>
          </button>

          {/* ปุ่ม: เพิ่มอุปกรณ์ใหม่ */}
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold shadow-md shadow-blue-500/25 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>เพิ่มอุปกรณ์ใหม่</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-2xl border flex items-center gap-3 text-xs font-bold shadow-sm animate-in fade-in slide-in-from-top-2 ${
            message.type === 'success'
              ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800'
              : 'bg-red-50/90 border-red-200 text-red-800'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* 2. แท็บแยกประเภท: ครุภัณฑ์ (1 ID = 1 อุปกรณ์) VS เบิกจ่าย (1 ID = หลายอุปกรณ์) */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-200/60 rounded-2xl w-fit flex-wrap">
        <button
          type="button"
          onClick={() => { setSelectedItemType('ALL'); setCurrentPage(1); }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
            selectedItemType === 'ALL'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>ทั้งหมด</span>
          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
            selectedItemType === 'ALL' ? 'bg-slate-900 text-white' : 'bg-slate-300/80 text-slate-700'
          }`}>
            {itemTypeCounts.ALL ?? 0}
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setSelectedItemType('ครุภัณฑ์'); setCurrentPage(1); }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
            selectedItemType === 'ครุภัณฑ์'
              ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/25'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Box className="w-4 h-4" />
          <span>ครุภัณฑ์</span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
            selectedItemType === 'ครุภัณฑ์' ? 'bg-white/20 text-white' : 'bg-slate-300 text-slate-700'
          }`}>
            1 ID = 1 ชิ้น • {itemTypeCounts['ครุภัณฑ์'] ?? 0}
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setSelectedItemType('เบิกจ่าย'); setCurrentPage(1); }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
            selectedItemType === 'เบิกจ่าย'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/25'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Boxes className="w-4 h-4" />
          <span>วัสดุเบิกจ่าย</span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
            selectedItemType === 'เบิกจ่าย' ? 'bg-white/20 text-white' : 'bg-slate-300 text-slate-700'
          }`}>
            1 ID = หลายชิ้น • {itemTypeCounts['เบิกจ่าย'] ?? 0}
          </span>
        </button>
      </div>

      {/* 3. Search Bar + Refresh (ตามภาพ Mockup) */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-2 shadow-xs flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search equipment by name, ID or category..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-11 pr-10 py-3 bg-transparent rounded-xl text-xs sm:text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          {search && (
            <button
              onClick={() => { setSearch(''); setCurrentPage(1); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="h-6 w-px bg-slate-200" />

        <button
          type="button"
          onClick={() => fetchEquipment()}
          title="รีเฟรชข้อมูล"
          className="p-3 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
        </button>
      </div>

      {/* 4. Category / Status Filter Pills (ตามภาพ Mockup) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {statusPills.map((pill) => {
          const isActive = selectedStatus === pill.value;
          return (
            <button
              key={pill.value}
              type="button"
              onClick={() => {
                setSelectedStatus(pill.value);
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 scale-[1.02]'
                  : 'bg-white/90 hover:bg-white text-slate-600 border border-slate-200/90 shadow-2xs hover:border-slate-300'
              }`}
            >
              {pill.color && <span className={`w-2 h-2 rounded-full ${pill.color}`} />}
              <span>{pill.label}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {pill.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 5. Equipment Table (ตามภาพ Mockup เป๊ะ + ตกแต่งด้วย Glassmorphic Container) */}
      <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50/70">
                <th className="px-6 py-4.5">ชื่ออุปกรณ์</th>
                <th className="px-6 py-4.5">ประเภท</th>
                <th className="px-6 py-4.5">รหัส</th>
                <th className="px-6 py-4.5">หมวดหมู่</th>
                <th className="px-6 py-4.5">คงเหลือ</th>
                <th className="px-6 py-4.5 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
              {loading && equipmentList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400 font-medium text-xs">
                    <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    <span>กำลังโหลดรายการอุปกรณ์...</span>
                  </td>
                </tr>
              ) : equipmentList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400 font-medium text-xs">
                    <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <span>ไม่พบรายการอุปกรณ์ที่ค้นหา</span>
                  </td>
                </tr>
              ) : (
                equipmentList.map((item) => (
                  <tr key={item.id} className="hover:bg-blue-50/30 transition-colors group">
                    {/* ชื่ออุปกรณ์ (กดเพื่อดูรายละเอียดพร้อมรูปภาพขนาดใหญ่) */}
                    <td className="px-6 py-4">
                      <div 
                        onClick={() => setSelectedItemForDetail(item)}
                        className="flex items-center gap-4 cursor-pointer group/title"
                        title="คลิกที่ชื่อเพื่อดูรายละเอียดอุปกรณ์"
                      >
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-slate-100 to-slate-50 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0 shadow-2xs group-hover/title:border-blue-500 group-hover/title:shadow-sm transition-all overflow-hidden">
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="w-full h-full object-cover group-hover/title:scale-110 transition-transform duration-300"
                            />
                          ) : (
                            <Package className="w-6 h-6 text-slate-400 group-hover/title:text-blue-600 transition-colors" />
                          )}
                        </div>
                        <div>
                          <p className="font-extrabold text-slate-900 text-sm sm:text-base group-hover/title:text-blue-600 transition-colors flex items-center gap-1.5">
                            <span>{item.name}</span>
                            <Eye className="w-3.5 h-3.5 text-blue-500 opacity-0 group-hover/title:opacity-100 transition-opacity" />
                          </p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            {item.location ? (
                              <>
                                <span className="text-[11px] text-slate-400 font-normal">
                                  {item.location}
                                </span>
                                <span className="text-slate-300">•</span>
                              </>
                            ) : null}
                            <select
                              value={item.status}
                              disabled={updatingId === item.id}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => {
                                e.stopPropagation();
                                handleQuickStatusChange(item, e.target.value as EquipmentData['status']);
                              }}
                              title="คลิกเพื่อเปลี่ยนสถานะอุปกรณ์ทันที"
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer focus:outline-none transition-colors ${
                                item.status === 'AVAILABLE'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                  : item.status === 'BORROWED'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200/80'
                                  : item.status === 'DAMAGED'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200/80'
                                  : item.status === 'LOST'
                                  ? 'bg-slate-100 text-slate-700 border-slate-300'
                                  : 'bg-amber-50 text-amber-700 border-amber-200/80'
                              }`}
                            >
                              <option value="AVAILABLE">● พร้อมใช้งาน</option>
                              <option value="BORROWED">● ยืม</option>
                              <option value="DAMAGED">● ชำรุด</option>
                              <option value="LOST">● สูญหาย</option>
                              <option value="SUSPENDED">● ระงับการใช้งาน</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* ประเภท (ครุภัณฑ์ vs เบิกจ่าย) */}
                    <td className="px-6 py-4">
                      {item.item_type === 'ครุภัณฑ์' ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-2xs">
                          <Box className="w-3.5 h-3.5 text-indigo-600" />
                          <span>ครุภัณฑ์</span>
                          <span className="text-[10px] text-indigo-500 font-bold">(1 ID = 1 ชิ้น)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs">
                          <Boxes className="w-3.5 h-3.5 text-blue-600" />
                          <span>เบิกจ่าย</span>
                          <span className="text-[10px] text-blue-500 font-bold">(หลายชิ้น)</span>
                        </span>
                      )}
                    </td>

                    {/* รหัส */}
                    <td className="px-6 py-4">
                      <span className="font-mono text-xs font-black text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200/80">
                        {item.code}
                      </span>
                    </td>

                    {/* หมวดหมู่ */}
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getCategoryColor(item.category)}`}>
                        {item.category}
                      </span>
                    </td>

                    {/* คงเหลือ + สถานะใช้งานจริง (ยืม / ชำรุด / สูญหาย) */}
                    <td className="px-6 py-4">
                      <div className="space-y-1.5">
                        <div className="flex items-baseline gap-1">
                          <span className={`font-black text-base ${item.available > 0 ? 'text-slate-900' : 'text-rose-600'}`}>
                            {item.available}
                          </span>
                          <span className="text-xs text-slate-400 font-semibold">
                            {item.item_type === 'ครุภัณฑ์' ? 'ชิ้น (ประจำตัว)' : `/ ${item.quantity} ${item.unit}`}
                          </span>
                        </div>
                        {/* Progress Bar เฉพาะรายการเบิกจ่ายที่คุมสต็อก */}
                        {item.item_type !== 'ครุภัณฑ์' && (
                          <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, Math.round((item.available / Math.max(1, item.quantity)) * 100))}%` }}
                              className={`h-full rounded-full ${
                                item.available === 0 
                                  ? 'bg-rose-500' 
                                  : item.available <= 2 
                                  ? 'bg-amber-500' 
                                  : 'bg-emerald-500'
                              }`}
                            />
                          </div>
                        )}
                        {/* ป้ายสรุปข้อมูลจริงจากใบยืมและแจ้งชำรุด */}
                        {((item.borrowed_qty ?? 0) > 0 || (item.damaged_qty ?? 0) > 0 || (item.lost_qty ?? 0) > 0) && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {(item.borrowed_qty ?? 0) > 0 && (
                              <span
                                title={
                                  item.active_borrowers && item.active_borrowers.length > 0
                                    ? item.active_borrowers
                                        .map((b) => `${b.user_name} (${b.request_no}): ${b.quantity} ${item.unit}`)
                                        .join('\n')
                                    : undefined
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200"
                              >
                                กำลังยืม {item.borrowed_qty} {item.unit}
                              </span>
                            )}
                            {(item.damaged_qty ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                แจ้งชำรุด {item.damaged_qty} {item.unit}
                              </span>
                            )}
                            {(item.lost_qty ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
                                สูญหาย {item.lost_qty} {item.unit}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* ACTIONS (Edit / Delete / QR Code) */}
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {/* ปุ่มดู QR Code */}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedItemForQR(item);
                            setQRModalMode('single');
                            setIsQRModalOpen(true);
                          }}
                          className="p-2 rounded-xl text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-all border border-transparent hover:border-purple-200 cursor-pointer shadow-2xs"
                          title="ดูและพิมพ์ป้าย QR Code"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>

                        {/* ปุ่ม Edit (Pencil) */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setIsModalOpen(true);
                          }}
                          className="p-2 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all border border-transparent hover:border-blue-200 cursor-pointer shadow-2xs"
                          title="แก้ไขข้อมูลอุปกรณ์"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {/* ปุ่ม Delete (Trash) */}
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all border border-transparent hover:border-red-200 cursor-pointer shadow-2xs"
                          title="ลบอุปกรณ์"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 6. Pagination (ตามภาพ Mockup: กลับ, 1, 2, ไปต่อ) */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/40">
          <p className="text-xs text-slate-400 font-medium">
            แสดง {equipmentList.length} จากทั้งหมด {totalCount} รายการ
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-white hover:border-slate-300 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer shadow-2xs"
            >
              กลับ
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`w-8 h-8 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  currentPage === page
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 scale-105'
                    : 'border border-slate-200 text-slate-700 bg-white hover:bg-slate-50'
                }`}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-white hover:border-slate-300 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer shadow-2xs"
            >
              ไปต่อ
            </button>
          </div>
        </div>
      </div>

      {/* Modal: แสดงรายละเอียดอุปกรณ์ พร้อมรูปภาพขนาดใหญ่ */}
      <EquipmentDetailModal
        isOpen={Boolean(selectedItemForDetail)}
        onClose={() => setSelectedItemForDetail(null)}
        equipment={selectedItemForDetail}
        onEdit={(item) => {
          setEditingItem(item);
          setIsModalOpen(true);
        }}
      />

      {/* Modal: เพิ่ม / แก้ไข อุปกรณ์ */}
      <EquipmentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={fetchEquipment}
        initialData={editingItem}
      />

      {/* Modal: QR Code Actions (Single / All Print / Scan) */}
      <EquipmentQRModal
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
        mode={qrModalMode}
        equipment={selectedItemForQR}
        allEquipment={equipmentList}
        onScanned={(code) => {
          setSearch(code);
          setCurrentPage(1);
        }}
      />
    </div>
  );
}
