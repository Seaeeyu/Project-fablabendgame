'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Search, RefreshCw, Plus, QrCode, Printer, 
  Edit3, Trash2, ChevronLeft, ChevronRight, 
  CheckCircle2, AlertCircle, Package, Scan, Eye,
  Sparkles, Layers, Clock, AlertTriangle, ShieldCheck,
  Check, ArrowRight, BarChart3, Wrench, X
} from 'lucide-react';
import EquipmentModal, { EquipmentData } from './EquipmentModal';
import EquipmentQRModal from './EquipmentQRModal';

export default function EquipmentManagementView() {
  const [equipmentList, setEquipmentList] = useState<EquipmentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipmentData | null>(null);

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
        t: String(Date.now()),
      });

      const res = await fetch(`/api/equipment?${params.toString()}`, { cache: 'no-store' });
      const data = await res.json();

      if (res.ok) {
        setEquipmentList(data.items || []);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.total || 0);
      }
    } catch {
      // Error handling
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, selectedStatus]);

  useEffect(() => {
    fetchEquipment();
  }, [fetchEquipment]);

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

  // Quick statistics calculated from list
  const stats = useMemo(() => {
    const total = totalCount || equipmentList.length;
    const available = equipmentList.filter((e) => e.status === 'AVAILABLE').length;
    const borrowed = equipmentList.filter((e) => e.status === 'BORROWED').length;
    const damaged = equipmentList.filter((e) => e.status === 'DAMAGED' || e.status === 'SUSPENDED').length;
    return { total, available, borrowed, damaged };
  }, [equipmentList, totalCount]);

  // Status Filter Pills definitions
  const statusPills = [
    { label: 'ทั้งหมด', value: 'ALL', count: totalCount },
    { label: 'พร้อมใช้งาน', value: 'AVAILABLE', color: 'bg-emerald-500' },
    { label: 'ยืม', value: 'BORROWED', color: 'bg-blue-500' },
    { label: 'ชำรุด', value: 'DAMAGED', color: 'bg-rose-500' },
    { label: 'สูญหาย', value: 'LOST', color: 'bg-slate-400' },
    { label: 'ระงับการใช้งาน', value: 'SUSPENDED', color: 'bg-amber-500' },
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

      {/* 2. Key Stats Strip (สถิติสรุปอุปกรณ์ เพิ่มความสวยงามและเห็นภาพรวม) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">อุปกรณ์ทั้งหมด</p>
            <p className="text-xl font-black text-slate-900 mt-1">{stats.total} <span className="text-xs text-slate-400 font-normal">รายการ</span></p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">พร้อมใช้งาน</p>
            <p className="text-xl font-black text-emerald-600 mt-1">{stats.available} <span className="text-xs text-slate-400 font-normal">รายการ</span></p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">กำลังถูกยืม</p>
            <p className="text-xl font-black text-indigo-600 mt-1">{stats.borrowed} <span className="text-xs text-slate-400 font-normal">รายการ</span></p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">ชำรุด / ส่งซ่อม</p>
            <p className="text-xl font-black text-rose-600 mt-1">{stats.damaged} <span className="text-xs text-slate-400 font-normal">รายการ</span></p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3. Search Bar + Refresh (ตามภาพ Mockup + ตกแต่งให้เด่นชัด) */}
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
                <th className="px-6 py-4.5">รหัส</th>
                <th className="px-6 py-4.5">หมวดหมู่</th>
                <th className="px-6 py-4.5">คงเหลือ</th>
                <th className="px-6 py-4.5 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
              {loading && equipmentList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-slate-400 font-medium text-xs">
                    <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    <span>กำลังโหลดรายการอุปกรณ์...</span>
                  </td>
                </tr>
              ) : equipmentList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-slate-400 font-medium text-xs">
                    <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <span>ไม่พบรายการอุปกรณ์ที่ค้นหา</span>
                  </td>
                </tr>
              ) : (
                equipmentList.map((item) => (
                  <tr key={item.id} className="hover:bg-blue-50/30 transition-colors group">
                    {/* ชื่ออุปกรณ์ */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-slate-100 to-slate-50 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0 shadow-2xs group-hover:border-blue-300 transition-colors">
                          <Package className="w-5 h-5 text-slate-500 group-hover:text-blue-600 transition-colors" />
                        </div>
                        <div>
                          <p className="font-extrabold text-slate-900 group-hover:text-blue-600 transition-colors">
                            {item.name}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] text-slate-400 font-normal">
                              {item.location}
                            </span>
                            <span className="text-slate-300">•</span>
                            {getStatusBadge(item.status)}
                          </div>
                        </div>
                      </div>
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

                    {/* คงเหลือ */}
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <div className="flex items-baseline gap-1">
                          <span className={`font-black text-base ${item.available > 0 ? 'text-slate-900' : 'text-rose-600'}`}>
                            {item.available}
                          </span>
                          <span className="text-xs text-slate-400 font-semibold">/ {item.quantity} {item.unit}</span>
                        </div>
                        {/* Progress Bar แสดงสัดส่วนคงเหลือ */}
                        <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${Math.min(100, Math.round((item.available / item.quantity) * 100))}%` }}
                            className={`h-full rounded-full ${
                              item.available === 0 
                                ? 'bg-rose-500' 
                                : item.available <= 2 
                                ? 'bg-amber-500' 
                                : 'bg-emerald-500'
                            }`}
                          />
                        </div>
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
