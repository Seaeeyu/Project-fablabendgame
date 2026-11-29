'use client';

import React, { useState } from 'react';
import { 
  X, Package, MapPin, Tag, Layers, ShieldCheck, 
  QrCode, Copy, Check, Box, Boxes, FileText, 
  Sparkles, ExternalLink, Edit3, ArrowRight, Eye, Calendar
} from 'lucide-react';
import { EquipmentData } from './EquipmentModal';
import QRCode from 'qrcode';

interface EquipmentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  equipment: EquipmentData | null;
  onEdit?: (item: EquipmentData) => void;
  onBorrow?: (item: EquipmentData) => void;
}

export default function EquipmentDetailModal({
  isOpen,
  onClose,
  equipment,
  onEdit,
  onBorrow,
}: EquipmentDetailModalProps) {
  const [copied, setCopied] = useState(false);
  const [qrUrl, setQrUrl] = useState<string>('');

  // Generate QR Code preview from equipment code
  React.useEffect(() => {
    if (equipment?.code) {
      QRCode.toDataURL(equipment.code, { width: 140, margin: 1 })
        .then((url) => setQrUrl(url))
        .catch(() => setQrUrl(''));
    } else {
      setQrUrl('');
    }
  }, [equipment]);

  if (!isOpen || !equipment) return null;

  const handleCopyCode = () => {
    if (equipment.code) {
      navigator.clipboard.writeText(equipment.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getStatusBadge = (status: EquipmentData['status']) => {
    switch (status) {
      case 'AVAILABLE':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            พร้อมใช้งาน (Available)
          </span>
        );
      case 'BORROWED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            กำลังถูกยืม (Borrowed)
          </span>
        );
      case 'DAMAGED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            ชำรุด (Damaged)
          </span>
        );
      case 'LOST':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300">
            <span className="w-2 h-2 rounded-full bg-slate-500" />
            สูญหาย (Lost)
          </span>
        );
      case 'SUSPENDED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            ระงับการใช้งาน (Suspended)
          </span>
        );
      default:
        return null;
    }
  };

  const isDurable = equipment.item_type === 'ครุภัณฑ์';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-6">
        
        {/* Soft top gradient line */}
        <div className="h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600" />

        {/* Modal Close Button (Floating) */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2.5 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-md transition-all cursor-pointer shadow-md"
          title="ปิดหน้าต่าง"
        >
          <X className="w-5 h-5" />
        </button>

        {/* 1. รูปภาพอุปกรณ์ขนาดใหญ่ (Hero Banner Image) */}
        <div className="relative w-full h-64 sm:h-72 bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200 overflow-hidden flex items-center justify-center">
          {equipment.image_url ? (
            <img
              src={equipment.image_url}
              alt={equipment.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-slate-400 p-6 text-center">
              <div className="w-20 h-20 rounded-3xl bg-white/80 border border-slate-200 shadow-sm flex items-center justify-center text-slate-300 mb-3">
                <Package className="w-10 h-10 text-slate-400" />
              </div>
              <p className="text-xs font-bold text-slate-500">ยังไม่มีรูปภาพสำหรับอุปกรณ์นี้</p>
              <p className="text-[11px] text-slate-400 mt-0.5">สามารถกดแก้ไขเพื่ออัปโหลดรูปภาพได้</p>
            </div>
          )}

          {/* Gradient Overlay at bottom of image */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent pointer-events-none" />

          {/* Floating Badges on top of image */}
          <div className="absolute top-4 left-4 flex items-center gap-2">
            {isDurable ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-indigo-600/90 text-white backdrop-blur-md shadow-md border border-indigo-400/30">
                <Box className="w-3.5 h-3.5" />
                <span>ครุภัณฑ์ (1 ID = 1 เครื่อง)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-600/90 text-white backdrop-blur-md shadow-md border border-blue-400/30">
                <Boxes className="w-3.5 h-3.5" />
                <span>วัสดุเบิกจ่าย (คุมสต็อก)</span>
              </span>
            )}
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/90 text-slate-800 backdrop-blur-md shadow-md">
              {equipment.category}
            </span>
          </div>

          {/* Floating Title & Status inside Image Bottom */}
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <h2 className="text-xl sm:text-2xl font-black text-white drop-shadow-md truncate">
              {equipment.name}
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-white/20 backdrop-blur-md text-white border border-white/20">
                ID: {equipment.code}
              </span>
              <span className="text-xs text-white/80">•</span>
              <span className="text-xs text-white/90 font-medium">
                {equipment.location || 'ห้องปฏิบัติการ FabLab'}
              </span>
            </div>
          </div>
        </div>

        {/* 2. รายละเอียดอุปกรณ์ (Details Body) */}
        <div className="p-6 space-y-6 max-h-[55vh] overflow-y-auto">
          
          {/* Quick Info Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            
            {/* สถานะ */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                สถานะอุปกรณ์
              </span>
              <div>
                {getStatusBadge(equipment.status)}
              </div>
            </div>

            {/* รหัสอุปกรณ์ (คลิกเพื่อคัดลอก) */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                รหัสอุปกรณ์
              </span>
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-xs font-black text-blue-700 truncate">
                  {equipment.code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  title="คัดลอกรหัส"
                  className="p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* จำนวนคงเหลือ */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                คงเหลือพร้อมใช้
              </span>
              <div className="flex items-baseline gap-1">
                <span className={`text-base font-black ${equipment.available > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {equipment.available}
                </span>
                <span className="text-xs text-slate-500 font-semibold">
                  {isDurable ? 'ชิ้น' : `/ ${equipment.quantity} ${equipment.unit}`}
                </span>
              </div>
            </div>

            {/* สถานที่จัดเก็บ */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                สถานที่จัดเก็บ
              </span>
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1 truncate" title={equipment.location}>
                <MapPin className="w-3 h-3 text-red-500 shrink-0" />
                <span className="truncate">{equipment.location || 'ตู้เก็บ A1'}</span>
              </span>
            </div>

            {/* วันที่ซื้อสินค้า (ถ้ามี) */}
            {equipment.purchase_date ? (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  วันที่ซื้อสินค้า
                </span>
                <span className="text-xs font-bold text-blue-800 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>{equipment.purchase_date}</span>
                </span>
              </div>
            ) : null}
          </div>

          {/* คำอธิบาย / รายละเอียดอุปกรณ์ */}
          <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              <span>รายละเอียด / สเปกอุปกรณ์</span>
            </h4>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
              {equipment.description && equipment.description.trim() ? (
                equipment.description
              ) : (
                <span className="text-slate-400 italic">ไม่มีข้อมูลรายละเอียดเพิ่มเติมสำหรับอุปกรณ์นี้</span>
              )}
            </p>
          </div>

          {/* ป้าย QR Code ประจำอุปกรณ์ */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-indigo-950 text-white flex items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold text-blue-300 uppercase tracking-wider">
                FABLAB ASSET QR CODE
              </span>
              <h5 className="text-xs font-bold text-white">
                ป้าย QR Code สร้างจากไอดีอุปกรณ์
              </h5>
              <p className="text-[11px] text-slate-300 font-mono">
                ID: {equipment.code}
              </p>
            </div>

            {qrUrl ? (
              <div className="p-2 bg-white rounded-xl shadow-md shrink-0">
                <img src={qrUrl} alt="QR Code" className="w-16 h-16 object-contain" />
              </div>
            ) : (
              <div className="w-16 h-16 bg-white/10 rounded-xl animate-pulse shrink-0" />
            )}
          </div>
        </div>

        {/* 3. Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
          >
            ปิด
          </button>

          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(equipment);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-all cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>แก้ไขข้อมูล</span>
              </button>
            )}

            {onBorrow && equipment.available > 0 && equipment.status === 'AVAILABLE' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBorrow(equipment);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-black shadow-md shadow-blue-500/25 transition-all cursor-pointer"
              >
                <span>ยืมอุปกรณ์นี้</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
