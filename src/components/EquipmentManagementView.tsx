'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { 
  Search, RefreshCw, Plus, QrCode, Printer, 
  Edit3, Trash2, ChevronLeft, ChevronRight, 
  CheckCircle2, AlertCircle, Package, Scan, Eye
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

  // Status Filter Pills definitions
  const statusPills = [
    { label: 'ทั้งหมด', value: 'ALL' },
    { label: 'พร้อมใช้งาน', value: 'AVAILABLE' },
    { label: 'ยืม', value: 'BORROWED' },
    { label: 'ชำรุด', value: 'DAMAGED' },
    { label: 'สูญหาย', value: 'LOST' },
    { label: 'ระงับการใช้งาน', value: 'SUSPENDED' },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header Actions (ตามภาพ Mockup) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            การจัดการอุปกรณ์
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            ระบบบริหารจัดการสต็อก รายการอุปกรณ์ และพิมพ์ป้าย QR Code
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* ปุ่ม: สแกน QR */}
          <button
            type="button"
            onClick={() => {
              setQRModalMode('scan');
              setIsQRModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-bold transition-all border border-slate-200/60 shadow-2xs cursor-pointer"
          >
            <Scan className="w-4 h-4 text-slate-600" />
            <span>สแกน QR</span>
          </button>

          {/* ปุ่ม: ปริ้น QR PDF */}
          <button
            type="button"
            onClick={() => {
              setQRModalMode('all');
              setIsQRModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-bold transition-all border border-slate-200/60 shadow-2xs cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-600" />
            <span>ปริ้น QR PDF</span>
          </button>

          {/* ปุ่ม: เพิ่มอุปกรณ์ใหม่ */}
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่มอุปกรณ์ใหม่</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2 text-xs font-bold shadow-2xs ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* 2. Search Bar + Refresh (ตามภาพ Mockup) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 shadow-xs flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search equipment by name, ID or category..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-10 pr-4 py-2.5 bg-transparent rounded-xl text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => fetchEquipment()}
          title="รีเฟรชข้อมูล"
          className="p-2.5 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
        </button>
      </div>

      {/* 3. Category / Status Filter Pills (ตามภาพ Mockup) */}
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
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer shadow-2xs ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white hover:bg-slate-50 text-slate-600 border border-slate-200'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* 4. Equipment Table (ตามภาพ Mockup เป๊ะ) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50/40">
                <th className="px-6 py-4">ชื่ออุปกรณ์</th>
                <th className="px-6 py-4">รหัส</th>
                <th className="px-6 py-4">หมวดหมู่</th>
                <th className="px-6 py-4">คงเหลือ</th>
                <th className="px-6 py-4 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm font-semibold text-slate-700">
              {loading && equipmentList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 font-medium text-xs">
                    กำลังโหลดรายการอุปกรณ์...
                  </td>
                </tr>
              ) : equipmentList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 font-medium text-xs">
                    ไม่พบรายการอุปกรณ์ที่ค้นหา
                  </td>
                </tr>
              ) : (
                equipmentList.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* ชื่ออุปกรณ์ */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0 font-bold text-xs">
                          <Package className="w-4 h-4 text-slate-500" />
                        </div>
                        <div>
                          <p className="font-extrabold text-slate-900">{item.name}</p>
                          <p className="text-[11px] text-slate-400 font-normal mt-0.5">{item.location}</p>
                        </div>
                      </div>
                    </td>

                    {/* รหัส */}
                    <td className="px-6 py-4 font-mono font-bold text-slate-600">
                      {item.code}
                    </td>

                    {/* หมวดหมู่ */}
                    <td className="px-6 py-4 font-medium text-slate-600">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                        {item.category}
                      </span>
                    </td>

                    {/* คงเหลือ */}
                    <td className="px-6 py-4">
                      <div className="flex items-baseline gap-1">
                        <span className={`font-black text-sm ${item.available > 0 ? 'text-slate-900' : 'text-red-600'}`}>
                          {item.available}
                        </span>
                        <span className="text-[11px] text-slate-400 font-medium">/ {item.quantity} {item.unit}</span>
                      </div>
                    </td>

                    {/* ACTIONS (Edit / Delete / QR) */}
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {/* ปุ่มดู QR Code */}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedItemForQR(item);
                            setQRModalMode('single');
                            setIsQRModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors cursor-pointer"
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
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                          title="แก้ไขข้อมูลอุปกรณ์"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {/* ปุ่ม Delete (Trash) */}
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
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

        {/* 5. Pagination (ตามภาพ Mockup: กลับ, 1, 2, ไปต่อ) */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            กลับ
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              type="button"
              onClick={() => setCurrentPage(page)}
              className={`w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                currentPage === page
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {page}
            </button>
          ))}

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            ไปต่อ
          </button>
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
