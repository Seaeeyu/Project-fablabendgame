'use client';

import React, { useState, useEffect } from 'react';
import { 
  X, Check, Sparkles, QrCode, AlertCircle, 
  Package, MapPin, Layers, Hash, Info, Image as ImageIcon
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
      QRCode.toDataURL(qrPayload, { width: 160, margin: 1 })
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-xs ${
              isEditing ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'
            }`}>
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {isEditing ? 'แก้ไขข้อมูลอุปกรณ์' : 'เพิ่มอุปกรณ์ใหม่ในระบบ'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEditing 
                  ? `แก้ไขรายละเอียดของอุปกรณ์รหัส ${form.code}` 
                  : 'กรอกรายละเอียดอุปกรณ์ กำหนดสต็อก และสร้าง QR Code ประจำอุปกรณ์'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Row 1: รหัสอุปกรณ์ & ปุ่ม Auto & หมวดหมู่ */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Hash className="w-3.5 h-3.5 text-slate-400" />
                  <span>รหัสอุปกรณ์ (Equipment Code)</span>
                  <span className="text-red-500">*</span>
                </label>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={handleAutoGenerateCode}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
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
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                หมวดหมู่อุปกรณ์ <span className="text-red-500">*</span>
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all cursor-pointer"
              >
                <option value="วัสดุ">วัสดุ (Consumable / Material)</option>
                <option value="เครื่องมือช่าง">เครื่องมือช่าง (Hand Tools)</option>
                <option value="เครื่องจักร">เครื่องจักร / เครื่องมือหนัก (Machinery)</option>
                <option value="อิเล็กทรอนิกส์">อุปกรณ์อิเล็กทรอนิกส์ / บอร์ด (Electronics)</option>
                <option value="โสตทัศนูปกรณ์">โสตทัศนูปกรณ์ (Audio / Visual)</option>
                <option value="อื่นๆ">อื่นๆ (Others)</option>
              </select>
            </div>
          </div>

          {/* Row 2: ชื่ออุปกรณ์ */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              ชื่ออุปกรณ์ (Equipment Name) <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="เช่น Alcohol Sensor (MQ-3), Ultrasonic Sensor, 3D Printer Ender-3"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
            />
          </div>

          {/* Row 3: จำนวนทั้งหมด & จำนวนคงเหลือ & หน่วยนับ */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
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
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                คงเหลือพร้อมใช้ <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                max={form.quantity}
                required
                value={form.available}
                onChange={(e) => setForm({ ...form, available: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                หน่วยนับ
              </label>
              <input
                type="text"
                placeholder="เช่น ชิ้น, ตัว, ชุด"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Row 4: สถานะอุปกรณ์ & สถานที่จัดเก็บ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                สถานะอุปกรณ์ (Status)
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all cursor-pointer"
              >
                <option value="AVAILABLE">พร้อมใช้งาน (Available)</option>
                <option value="BORROWED">ยืม (Borrowed)</option>
                <option value="DAMAGED">ชำรุด (Damaged)</option>
                <option value="LOST">สูญหาย (Lost)</option>
                <option value="SUSPENDED">ระงับการใช้งาน (Suspended)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>สถานที่จัดเก็บ / ตำแหน่ง</span>
              </label>
              <input
                type="text"
                placeholder="เช่น ตู้เก็บเซนเซอร์ B1, ชั้นวาง 2"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Row 5: รายละเอียด & QR Code Preview Card */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-8">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                รายละเอียดอุปกรณ์ / คำแนะนำการใช้งาน
              </label>
              <textarea
                rows={3}
                placeholder="ใส่ข้อมูลสเปก ยี่ห้อ หรือข้อควรระวังในการยืมใช้งาน..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all resize-none"
              />
            </div>

            {/* QR Preview Card */}
            <div className="sm:col-span-4 p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-center">
              <p className="text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                <QrCode className="w-3.5 h-3.5 text-blue-600" />
                <span>ป้าย QR ประจำอุปกรณ์</span>
              </p>
              {qrPreview ? (
                <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                  <img src={qrPreview} alt="QR Code Preview" className="w-24 h-24 object-contain" />
                  <p className="text-[10px] font-bold text-slate-700 tracking-wider font-mono mt-0.5">
                    ID: {form.code}
                  </p>
                </div>
              ) : (
                <div className="w-24 h-24 rounded-lg bg-slate-200/60 flex items-center justify-center text-slate-400 text-xs font-medium">
                  ใส่รหัสอุปกรณ์
                </div>
              )}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-600 text-xs font-semibold transition-all cursor-pointer"
            >
              ยกเลิก
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'กำลังบันทึก...' : isEditing ? 'บันทึกการแก้ไข' : 'เพิ่มอุปกรณ์'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
