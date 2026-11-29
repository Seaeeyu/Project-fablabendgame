'use client';

import React, { useState, useEffect } from 'react';
import { 
  X, Check, Sparkles, AlertCircle, 
  Package, Layers, Hash, Image as ImageIcon,
  ShieldCheck, Tag, UploadCloud, Camera, Trash2,
  Boxes, MapPin, Calendar, FileText
} from 'lucide-react';

export interface EquipmentData {
  id?: number;
  code: string;
  name: string;
  item_type?: 'ครุภัณฑ์' | 'เบิกจ่าย';
  category: string;
  quantity: number;
  available: number;
  unit: string;
  location?: string;
  status: 'AVAILABLE' | 'BORROWED' | 'DAMAGED' | 'LOST' | 'SUSPENDED';
  description?: string;
  purchase_date?: string;
  image_url?: string;
}

interface EquipmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialData?: EquipmentData | null;
}

export default function EquipmentModal({
  isOpen,
  onClose,
  onSaved,
  initialData,
}: EquipmentModalProps) {
  const isEditing = Boolean(initialData && initialData.id);

  const [form, setForm] = useState<EquipmentData>({
    code: '',
    name: '',
    item_type: 'ครุภัณฑ์',
    category: 'วัสดุ',
    quantity: 1,
    available: 1,
    unit: 'ชิ้น',
    location: '',
    status: 'AVAILABLE',
    description: '',
    purchase_date: '',
    image_url: '',
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ฟังก์ชันคำนวณรหัสอุปกรณ์ตาม วันที่ เดือน ปี เวลา ชั่วโมง นาที วินาที (DDMMYYYYHHmmss)
  const generateTimestampCode = () => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const d = pad(now.getDate());
    const m = pad(now.getMonth() + 1);
    const y = now.getFullYear();
    const hh = pad(now.getHours());
    const mm = pad(now.getMinutes());
    const ss = pad(now.getSeconds());
    return `${d}${m}${y}${hh}${mm}${ss}`;
  };

  // ดึงรหัสอุปกรณ์อัตโนมัติตาม วันที่ เดือน ปี เวลา ชั่วโมง นาที วินาที
  const fetchNextCode = async () => {
    try {
      const res = await fetch(`/api/equipment?action=next_code&t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.nextCode) {
        setForm((prev) => ({ ...prev, code: data.nextCode }));
        return data.nextCode;
      }
    } catch (e) {
      console.error('Failed to fetch next equipment code', e);
    }
    const fallback = generateTimestampCode();
    setForm((prev) => ({ ...prev, code: fallback }));
    return fallback;
  };

  // Sync form when modal opens or initialData changes
  useEffect(() => {
    if (initialData) {
      // โหมดแก้ไข: คงรหัสอุปกรณ์เดิมเสมอ (ห้ามเปลี่ยนไอดี)
      setForm({
        ...initialData,
        item_type: initialData.item_type || 'ครุภัณฑ์',
        location: initialData.location || '',
        description: initialData.description || '',
        purchase_date: initialData.purchase_date || '',
        image_url: initialData.image_url || '',
      });
    } else if (isOpen) {
      // โหมดเพิ่มใหม่: รันไอดีอัตโนมัติตาม วันที่ เดือน ปี เวลา ชั่วโมง นาที วินาที
      const newTimestampCode = generateTimestampCode();
      setForm({
        code: newTimestampCode,
        name: '',
        item_type: 'ครุภัณฑ์',
        category: 'วัสดุ',
        quantity: 1,
        available: 1,
        unit: 'ชิ้น',
        location: '',
        status: 'AVAILABLE',
        description: '',
        purchase_date: '',
        image_url: '',
      });
      // ยืนยันรหัสจากระบบ
      fetchNextCode();
    }
    setError(null);
  }, [initialData, isOpen]);

  // ฟังก์ชันสลับประเภทอุปกรณ์ (ครุภัณฑ์ vs เบิกจ่าย)
  const handleTypeChange = (type: 'ครุภัณฑ์' | 'เบิกจ่าย') => {
    if (type === 'ครุภัณฑ์') {
      setForm((prev) => ({
        ...prev,
        item_type: 'ครุภัณฑ์',
        quantity: 1,
        available: 1,
        unit: 'เครื่อง/ชิ้น',
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        item_type: 'เบิกจ่าย',
        quantity: prev.quantity > 1 ? prev.quantity : 10,
        available: prev.available > 1 ? prev.available : 10,
        unit: 'ชิ้น',
      }));
    }
  };

  // ฟังก์ชันอัปโหลดและปรับขนาดภาพอุปกรณ์แบบอัตโนมัติ
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WebP)');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 800;
        let width = img.width;
        let height = img.height;

        if (width > height && width > MAX_DIM) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        } else if (height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.85);
          setForm((prev) => ({ ...prev, image_url: compressed }));
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const isDurable = form.item_type === 'ครุภัณฑ์';

    if (!form.name.trim()) {
      setError('กรุณากรอกชื่ออุปกรณ์');
      return;
    }

    // จัดการรหัสอุปกรณ์:
    // โหมดแก้ไข: ใช้รหัสเดิมเสมอ ห้ามเปลี่ยนไอดี
    // โหมดเพิ่มใหม่: ใช้รหัสตาม วันที่ เดือน ปี เวลา ชั่วโมง นาที วินาที ที่กดเพิ่ม
    let submitCode = form.code ? form.code.trim() : '';
    if (isEditing) {
      submitCode = initialData?.code || form.code;
    } else if (!submitCode) {
      submitCode = generateTimestampCode();
    }

    setSaving(true);

    try {
      const endpoint = '/api/equipment';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          code: submitCode,
          item_type: form.item_type || 'ครุภัณฑ์',
          quantity: isDurable ? 1 : form.quantity,
          available: isDurable ? 1 : form.available,
          location: form.location || '',
          description: form.description || '',
          purchase_date: form.purchase_date || '',
          image_url: form.image_url || '',
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');

      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const isDurable = form.item_type === 'ครุภัณฑ์';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-6">
        
        {/* Soft gradient banner on top */}
        <div className="h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600" />

        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
          <div className="flex items-center gap-3.5">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-sm ${
              isEditing 
                ? 'bg-amber-50 text-amber-600 border border-amber-200/80' 
                : 'bg-blue-50 text-blue-600 border border-blue-200/80'
            }`}>
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-slate-900">
                  {isEditing ? 'แก้ไขข้อมูลอุปกรณ์' : 'เพิ่มอุปกรณ์ใหม่เข้าระบบ'}
                </h3>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  isEditing ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                }`}>
                  {isEditing ? 'UPDATE' : 'NEW ASSET'}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-1.5 flex-wrap">
                {isEditing ? (
                  <>
                    <span>แก้ไขข้อมูลอุปกรณ์รหัส</span>
                    <span className="font-mono font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md border border-amber-300">
                      {form.code}
                    </span>
                    <span className="text-[11px] text-slate-400">(รหัสเดิมคงที่ ไม่เปลี่ยน)</span>
                  </>
                ) : (
                  <>
                    <span>รหัสอัตโนมัติ:</span>
                    <span className="font-mono font-bold text-blue-800 bg-blue-100/80 px-2 py-0.5 rounded-md border border-blue-300">
                      {form.code || 'กำลังรันรหัสตามเวลา...'}
                    </span>
                    <span className="text-[11px] text-slate-400">(วันที่-เวลา)</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50/90 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* แถวที่ 1: ประเภทรายการ (Dropdown) + หมวดหมู่อุปกรณ์ */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            {/* ประเภทรายการ (Dropdown ตามที่ขอ) */}
            <div className="sm:col-span-6">
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Boxes className="w-3.5 h-3.5 text-blue-600" />
                <span>ประเภทรายการ (Item Type)</span>
                <span className="text-red-500">*</span>
              </label>
              <select
                value={form.item_type}
                onChange={(e) => handleTypeChange(e.target.value as 'ครุภัณฑ์' | 'เบิกจ่าย')}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white cursor-pointer shadow-2xs"
              >
                <option value="ครุภัณฑ์">📦 ครุภัณฑ์ (1 ID = 1 อุปกรณ์ / ต้องคืน)</option>
                <option value="เบิกจ่าย">🏷️ เบิกจ่าย (1 ID = หลายชิ้น / คุมสต็อก)</option>
              </select>
            </div>

            {/* หมวดหมู่อุปกรณ์ */}
            <div className="sm:col-span-6">
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-blue-600" />
                <span>หมวดหมู่อุปกรณ์</span>
                <span className="text-red-500">*</span>
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all cursor-pointer shadow-2xs"
              >
                <option value="วัสดุ">วัสดุ (Consumable / Sensor Modules)</option>
                <option value="เครื่องมือช่าง">เครื่องมือช่าง (Hand Tools / Measuring)</option>
                <option value="เครื่องจักร">เครื่องจักร / เครื่องมือหนัก (3D Printer, Laser)</option>
                <option value="อิเล็กทรอนิกส์">อุปกรณ์อิเล็กทรอนิกส์ / บอร์ด (Electronics)</option>
                <option value="โสตทัศนูปกรณ์">โสตทัศนูปกรณ์ (Audio / Video Studio)</option>
                <option value="อื่นๆ">อื่นๆ (Others)</option>
              </select>
            </div>
          </div>

          {/* ชื่ออุปกรณ์ */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              ชื่ออุปกรณ์ (Equipment Name) <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="เช่น Alcohol Sensor (MQ-3), Ultrasonic Sensor, เครื่องพิมพ์ 3D"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all shadow-2xs"
            />
          </div>

          {/* แถว: สถานที่จัดเก็บ + วันที่ซื้อสินค้า (แบบปฏิทิน) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            {/* สถานที่จัดเก็บ */}
            <div className="sm:col-span-6">
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                <span>สถานที่จัดเก็บ (Location)</span>
              </label>
              <input
                type="text"
                placeholder="เช่น ตู้เก็บอุปกรณ์ A1, โต๊ะปฏิบัติการ 1, ห้องเครื่องจักร"
                value={form.location || ''}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all shadow-2xs"
              />
            </div>

            {/* วันที่ซื้อสินค้า (ปฏิทิน) */}
            <div className="sm:col-span-6">
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>วันที่ซื้อสินค้า (Purchase Date)</span>
              </label>
              <input
                type="date"
                value={form.purchase_date || ''}
                onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all shadow-2xs cursor-pointer"
              />
            </div>
          </div>

          {/* แถบการจัดการสต็อกและจำนวน (แสดงเฉพาะ "เบิกจ่าย" ส่วน "ครุภัณฑ์" นำออกตามที่ระบุ) */}
          {!isDurable && (
            <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-600" />
                  <span>การจัดการสต็อกและจำนวน</span>
                </p>
                <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg">
                  เบิกจ่าย 1 ID = หลายชิ้น
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    จำนวนทั้งหมด <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required={!isDurable}
                    value={form.quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10) || 1;
                      setForm({
                        ...form,
                        quantity: val,
                        available: isEditing ? Math.min(form.available, val) : val,
                      });
                    }}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    คงเหลือพร้อมใช้ <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={form.quantity}
                    required={!isDurable}
                    value={form.available}
                    onChange={(e) => setForm({ ...form, available: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-black text-emerald-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    หน่วยนับ
                  </label>
                  <input
                    type="text"
                    placeholder="ชิ้น, ตัว, ชุด"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Section: สถานะ & รูปภาพอุปกรณ์ */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
            {/* ซ้าย: สถานะอุปกรณ์ และ ข้อมูลแนะนำ */}
            <div className="sm:col-span-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                  <span>สถานะอุปกรณ์ (Status)</span>
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white cursor-pointer shadow-2xs"
                >
                  <option value="AVAILABLE">🟢 พร้อมใช้งาน (Available)</option>
                  <option value="BORROWED">🔵 กำลังถูกยืม (Borrowed)</option>
                  <option value="DAMAGED">🔴 ชำรุด (Damaged)</option>
                  <option value="LOST">⚪ สูญหาย (Lost)</option>
                  <option value="SUSPENDED">🟠 ระงับการใช้งาน (Suspended)</option>
                </select>
              </div>

              {/* Note Card */}
              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-100 flex items-start gap-2.5">
                <ImageIcon className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-[11px] text-blue-900 leading-relaxed font-medium">
                  {isDurable ? (
                    <span>
                      <strong className="text-indigo-900">ครุภัณฑ์ (1 ID = 1 อุปกรณ์):</strong> รหัสจะถูกบันทึกและสร้างป้ายให้อัตโนมัติ โดยระบุอุปกรณ์เฉพาะชิ้นเดียวสำหรับติดตามการยืม-คืน
                    </span>
                  ) : (
                    <span>
                      <strong className="text-blue-900">วัสดุเบิกจ่าย (นับสต็อก):</strong> 1 รหัสคุมสต็อกหลายชิ้น สามารถเบิกจ่าย คืนบางส่วน หรือใช้หมดไปได้
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* ขวา: รูปภาพอุปกรณ์ */}
            <div className="sm:col-span-6">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                  <span>รูปภาพอุปกรณ์</span>
                </label>
                {form.image_url && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, image_url: '' }))}
                    className="text-[11px] text-red-500 hover:text-red-700 font-bold flex items-center gap-0.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ลบรูป</span>
                  </button>
                )}
              </div>

              {form.image_url ? (
                <div className="relative group rounded-2xl border-2 border-slate-200 overflow-hidden bg-slate-50 h-48 flex items-center justify-center shadow-xs">
                  <img
                    src={form.image_url}
                    alt={form.name || 'Equipment'}
                    className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                  />
                  <label className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white text-xs font-bold transition-opacity cursor-pointer">
                    <Camera className="w-7 h-7 mb-1.5 text-white" />
                    <span>คลิกเพื่อเปลี่ยนรูปภาพ</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center h-48 px-4 py-4 rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50/70 hover:bg-blue-50/40 text-slate-500 transition-all cursor-pointer group text-center">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-center text-blue-600 mb-2.5 group-hover:scale-110 group-hover:border-blue-300 transition-all">
                    <UploadCloud className="w-6 h-6 text-blue-600" />
                  </div>
                  <span className="text-sm font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                    คลิกแทรกรูปอุปกรณ์
                  </span>
                  <span className="text-xs text-slate-400 mt-1">
                    รองรับไฟล์ JPG, PNG, WebP
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {/* รายละเอียด / หมายเหตุ (Description & Notes) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              <span>รายละเอียด / หมายเหตุ (Description & Notes)</span>
            </label>
            <textarea
              rows={3}
              placeholder="ระบุรายละเอียดเพิ่มเติม สเปก หรือหมายเหตุของอุปกรณ์ เช่น ยี่ห้อ รุ่น รหัสครุภัณฑ์ หรือเงื่อนไขการใช้งาน..."
              value={form.description || ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all shadow-2xs resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
            >
              ยกเลิก
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-black shadow-md shadow-blue-500/25 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>{saving ? 'กำลังบันทึก...' : isEditing ? 'บันทึกการแก้ไข' : 'เพิ่มอุปกรณ์'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
