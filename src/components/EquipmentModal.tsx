'use client';

import React, { useState, useEffect } from 'react';
import { 
  X, Check, Sparkles, QrCode, AlertCircle, 
  Package, MapPin, Layers, Hash, Info, Image as ImageIcon,
  Sliders, ShieldCheck, Tag, ArrowRight
} from 'lucide-react';
import QRCode from 'qrcode';

export interface EquipmentData {
  id?: number;
  code: string;
  name: string;
  category: string;
  quantity: number;
  available: number;
  unit: string;
  location: string;
  status: 'AVAILABLE' | 'BORROWED' | 'DAMAGED' | 'LOST' | 'SUSPENDED';
  description?: string;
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
    category: 'วัสดุ',
    quantity: 1,
    available: 1,
    unit: 'ชิ้น',
    location: 'ตู้เก็บอุปกรณ์ A1',
    status: 'AVAILABLE',
    description: '',
    image_url: '',
  });

  const [qrPreview, setQrPreview] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync form when modal opens or initialData changes
  useEffect(() => {
    if (initialData) {
      setForm({
        ...initialData,
        description: initialData.description || '',
        image_url: initialData.image_url || '',
      });
    } else {
      setForm({
        code: '',
        name: '',
        category: 'วัสดุ',
        quantity: 1,
        available: 1,
        unit: 'ชิ้น',
        location: 'ตู้เก็บอุปกรณ์ A1',
        status: 'AVAILABLE',
        description: '',
        image_url: '',
      });
    }
    setError(null);
  }, [initialData, isOpen]);

  // Generate live QR Code preview whenever code or name changes
  useEffect(() => {
    if (form.code) {
      const qrPayload = JSON.stringify({
        sys: 'FABLAB-RMUTT',
        code: form.code,
        name: form.name || 'Equipment',
      });
      QRCode.toDataURL(qrPayload, { width: 180, margin: 1 })
        .then((url) => setQrPreview(url))
        .catch(() => setQrPreview(''));
    } else {
      setQrPreview('');
    }
  }, [form.code, form.name]);

  if (!isOpen) return null;

  // Auto-generate code
  const handleAutoGenerateCode = () => {
    const randomNum = Math.floor(100 + Math.random() * 900);
    setForm((prev) => ({ ...prev, code: String(randomNum) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.code.trim()) {
      setError('กรุณากรอกรหัสอุปกรณ์');
      return;
    }
    if (!form.name.trim()) {
      setError('กรุณากรอกชื่ออุปกรณ์');
      return;
    }

    setSaving(true);

    try {
      const endpoint = '/api/equipment';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-6">
        
        {/* Soft gradient banner on top */}
        <div className="h-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600" />

        {/* Header */}
        <div className="px-7 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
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
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {isEditing 
                  ? `แก้ไขรายละเอียดของอุปกรณ์รหัส ${form.code}` 
                  : 'กรอกรายละเอียดเพื่อลงทะเบียนอุปกรณ์ใหม่และสร้างป้าย QR Code'}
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
        <form onSubmit={handleSubmit} className="p-7 space-y-6">
          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50/90 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: ข้อมูลหลัก */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            {/* รหัสอุปกรณ์ */}
            <div className="sm:col-span-5">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-blue-600" />
                  <span>รหัสอุปกรณ์ (Code)</span>
                  <span className="text-red-500">*</span>
                </label>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={handleAutoGenerateCode}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>สุ่มรหัส</span>
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                placeholder="เช่น 001 หรือ EQ-01"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all shadow-2xs"
              />
            </div>

            {/* หมวดหมู่อุปกรณ์ */}
            <div className="sm:col-span-7">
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

          {/* Section 2: สต็อกและจำนวน */}
          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              <span>การจัดการสต็อกและจำนวน</span>
            </p>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  จำนวนทั้งหมด <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  required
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
                  required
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

          {/* Section 3: สถานะ & ตำแหน่งจัดเก็บ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                <span>สถานที่จัดเก็บ / ตำแหน่ง</span>
              </label>
              <input
                type="text"
                placeholder="เช่น ตู้เก็บเซนเซอร์ B1, ชั้นวาง 2"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white shadow-2xs"
              />
            </div>
          </div>

          {/* Section 4: รายละเอียด & ป้าย QR Preview Card สไตล์ Asset Tag */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-7">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                รายละเอียดอุปกรณ์ / คำแนะนำการใช้งาน
              </label>
              <textarea
                rows={4}
                placeholder="ระบุสเปก ยี่ห้อ หรือคำแนะนำสำหรับนักศึกษาเมื่อยืมใช้งาน..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all resize-none shadow-2xs"
              />
            </div>

            {/* QR Asset Tag Card Preview */}
            <div className="sm:col-span-5 p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-md flex flex-col items-center justify-center text-center">
              <div className="w-full flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-[10px] font-mono tracking-widest text-slate-300">
                <span>FABLAB ASSET</span>
                <span>RMUTT</span>
              </div>

              {qrPreview ? (
                <div className="bg-white p-2 rounded-xl shadow-inner my-1">
                  <img src={qrPreview} alt="QR Code Preview" className="w-24 h-24 object-contain" />
                </div>
              ) : (
                <div className="w-24 h-24 rounded-xl bg-white/10 flex items-center justify-center text-slate-400 text-xs">
                  ใส่รหัสอุปกรณ์
                </div>
              )}

              <p className="font-mono text-xs font-black text-white tracking-widest mt-2">
                ID: {form.code || '---'}
              </p>
              <p className="text-[10px] text-slate-300 truncate w-full px-1">
                {form.name || 'Equipment Name'}
              </p>
            </div>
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
