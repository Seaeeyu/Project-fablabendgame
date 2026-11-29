'use client';

import React, { useEffect, useState } from 'react';
import { 
  Sliders, CheckCircle2, AlertCircle, Save, RotateCcw, 
  CreditCard, Calendar, AlertOctagon, Building2, Check, Sparkles
} from 'lucide-react';

export default function PolicySettingsView() {
  const [currentPolicy, setCurrentPolicy] = useState({
    finePerDay: '50',
    maxBorrowDays: '14',
    bankName: 'ธนาคารกสิกรไทย (K-Bank)',
    accountNumber: '012-3-45678-9',
    accountName: 'กองทุนห้องปฏิบัติการ FabLab มทร.ธัญบุรี',
    status: 'Active'
  });

  const [formData, setFormData] = useState({ ...currentPolicy });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchPolicy = async () => {
    try {
      const res = await fetch('/api/settings/policy');
      const data = await res.json();
      if (data.policy) {
        setCurrentPolicy(data.policy);
        setFormData(data.policy);
      }
    } catch {
      // Use defaults
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPolicy();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch('/api/settings/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setCurrentPolicy({ ...formData });
      setMessage({ text: 'บันทึกการเปลี่ยนแปลงนโยบายระบบสำเร็จเรียบร้อย', type: 'success' });
    } catch (err: any) {
      setMessage({ text: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData({ ...currentPolicy });
    setMessage(null);
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {message && (
        <div
          className={`p-4 rounded-xl border flex items-center gap-2 text-sm shadow-xs ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Main Grid: Left Side (Current Policy Card) + Right Side (Edit Policy Form) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* 1. LEFT CARD: นโยบายปัจจุบัน (Active Policy Preview) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="text-base font-extrabold text-slate-900">นโยบายปัจจุบัน</h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
              Active
            </span>
          </div>

          {/* ค่าปรับเกินกำหนด */}
          <div>
            <p className="text-xs font-semibold text-slate-400">ค่าปรับเกินกำหนด</p>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-black text-blue-600">{currentPolicy.finePerDay} บาท</span>
              <span className="text-xs text-slate-500 font-medium">/ วัน</span>
            </div>
          </div>

          {/* ระยะเวลาการยืมสูงสุด */}
          <div>
            <p className="text-xs font-semibold text-slate-400">ระยะเวลาการยืมสูงสุด</p>
            <p className="text-2xl font-black text-slate-800 mt-1">{currentPolicy.maxBorrowDays} วัน</p>
          </div>

          {/* ช่องทางชำระเงิน */}
          <div>
            <p className="text-xs font-semibold text-slate-400 mb-2">ช่องทางชำระเงิน / ค่าปรับ</p>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
              <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                {currentPolicy.bankName}
              </p>
              <p className="font-mono text-sm font-black text-slate-900 tracking-wider">
                {currentPolicy.accountNumber}
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                ชื่อบัญชี: <span className="text-slate-700 font-semibold">{currentPolicy.accountName}</span>
              </p>
            </div>
          </div>
        </div>

        {/* 2. RIGHT CARD: ฟอร์มแก้ไขนโยบายระบบ (Edit Policy Form) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-xs">
          {/* Header of Form */}
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 mb-6">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">แก้ไขนโยบายระบบ</h3>
              <p className="text-xs text-slate-400">ปรับเปลี่ยนเงื่อนไขการยืม-คืน ค่าปรับ และบัญชีรับเงินของห้อง FabLab</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            {/* Row 1: ค่าปรับเกินกำหนด + ระยะเวลาการยืมสูงสุด */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ค่าปรับเกินกำหนด (บาท ต่อ วัน) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    required
                    value={formData.finePerDay}
                    onChange={(e) => setFormData({ ...formData, finePerDay: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white pr-12 transition-all"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 pointer-events-none">
                    บาท
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ระยะเวลาการยืมสูงสุด (วัน) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.maxBorrowDays}
                    onChange={(e) => setFormData({ ...formData, maxBorrowDays: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white pr-12 transition-all"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 pointer-events-none">
                    วัน
                  </span>
                </div>
              </div>
            </div>

            {/* Section: ช่องทางโอนเงิน / ชำระเงิน */}
            <div className="space-y-4 pt-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1.5">
                ช่องทางโอนเงิน / ชำระค่าปรับ
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ธนาคาร
                  </label>
                  <select
                    value={formData.bankName}
                    onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all cursor-pointer"
                  >
                    <option value="ธนาคารกสิกรไทย (K-Bank)">ธนาคารกสิกรไทย (K-Bank)</option>
                    <option value="ธนาคารกรุงไทย (Krungthai)">ธนาคารกรุงไทย (Krungthai)</option>
                    <option value="ธนาคารไทยพาณิชย์ (SCB)">ธนาคารไทยพาณิชย์ (SCB)</option>
                    <option value="ธนาคารกรุงเทพ (BBL)">ธนาคารกรุงเทพ (BBL)</option>
                    <option value="พร้อมเพย์ (PromptPay)">พร้อมเพย์ (PromptPay)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เลขที่บัญชี
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="xxx-x-xxxxx-x"
                    value={formData.accountNumber}
                    onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ชื่อบัญชี
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น กองทุนห้องปฏิบัติการ FabLab คณะวิทยาศาสตร์ฯ"
                  value={formData.accountName}
                  onChange={(e) => setFormData({ ...formData, accountName: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
                />
              </div>
            </div>

            {/* Action Buttons: ยกเลิก + กดยืนยันการเปลี่ยนแปลง (ตรงตามภาพ) */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-600 text-xs sm:text-sm font-semibold transition-all cursor-pointer"
              >
                ยกเลิก
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{saving ? 'กำลังบันทึก...' : 'กดยืนยันการเปลี่ยนแปลง'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
