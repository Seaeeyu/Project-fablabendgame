'use client';

import React, { useState, useEffect } from 'react';
import { X, Printer, Download, QrCode, Scan, Camera, Sparkles, Check } from 'lucide-react';
import QRCode from 'qrcode';
import { EquipmentData } from './EquipmentModal';

interface EquipmentQRModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'single' | 'all' | 'scan';
  equipment?: EquipmentData | null;
  allEquipment?: EquipmentData[];
  onScanned?: (code: string) => void;
}

export default function EquipmentQRModal({
  isOpen,
  onClose,
  mode,
  equipment,
  allEquipment = [],
  onScanned,
}: EquipmentQRModalProps) {
  const [singleQR, setSingleQR] = useState<string>('');
  const [multiQRs, setMultiQRs] = useState<{ [id: string]: string }>({});
  const [manualScanInput, setManualScanInput] = useState('');

  // Generate QR for single equipment
  useEffect(() => {
    if (mode === 'single' && equipment) {
      const payload = JSON.stringify({
        sys: 'FABLAB-RMUTT',
        code: equipment.code,
        name: equipment.name,
      });
      QRCode.toDataURL(payload, { width: 220, margin: 1 })
        .then((url) => setSingleQR(url))
        .catch(() => setSingleQR(''));
    }
  }, [mode, equipment]);

  // Generate QRs for all equipment for printing PDF/sheet
  useEffect(() => {
    if (mode === 'all' && allEquipment.length > 0) {
      const map: { [id: string]: string } = {};
      Promise.all(
        allEquipment.map(async (item) => {
          const payload = JSON.stringify({
            sys: 'FABLAB-RMUTT',
            code: item.code,
            name: item.name,
          });
          const url = await QRCode.toDataURL(payload, { width: 150, margin: 1 });
          map[item.code] = url;
        })
      ).then(() => setMultiQRs(map));
    }
  }, [mode, allEquipment]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleManualScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualScanInput.trim() && onScanned) {
      onScanned(manualScanInput.trim());
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shadow-xs">
              {mode === 'scan' ? <Scan className="w-5 h-5" /> : <QrCode className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {mode === 'scan'
                  ? 'สแกน QR Code อุปกรณ์'
                  : mode === 'all'
                  ? 'พิมพ์ป้าย QR Code อุปกรณ์ทั้งหมด (A4 Sheet)'
                  : `QR Code: ${equipment?.name}`}
              </h3>
              <p className="text-xs text-slate-500">
                {mode === 'scan'
                  ? 'ใช้กล้องสแกนหรือพิมพ์รหัสอุปกรณ์เพื่อค้นหาและตรวจสอบ'
                  : 'ป้าย QR Code มาตรฐานห้องปฏิบัติการ FabLab RMUTT'}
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

        {/* Content Body */}
        <div className="p-6">
          {/* MODE 1: SINGLE QR */}
          {mode === 'single' && equipment && (
            <div className="flex flex-col items-center justify-center text-center space-y-4 py-4">
              <div className="p-4 bg-white rounded-2xl border-2 border-slate-200 shadow-md flex flex-col items-center">
                <div className="text-center mb-2">
                  <p className="text-[11px] font-black text-purple-700 tracking-wider">FABLAB RMUTT</p>
                  <p className="text-xs font-bold text-slate-800 truncate max-w-[200px]">{equipment.name}</p>
                </div>
                {singleQR ? (
                  <img src={singleQR} alt="QR Code" className="w-48 h-48 object-contain" />
                ) : (
                  <div className="w-48 h-48 bg-slate-100 animate-pulse rounded-lg" />
                )}
                <div className="mt-2 text-center">
                  <p className="font-mono text-xs font-black text-slate-900 tracking-widest">
                    ID: {equipment.code}
                  </p>
                  <p className="text-[10px] text-slate-400">{equipment.location}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>พิมพ์ป้าย QR Code</span>
                </button>
                {singleQR && (
                  <a
                    href={singleQR}
                    download={`QR_${equipment.code}_${equipment.name}.png`}
                    className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>ดาวน์โหลดรูปภาพ</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* MODE 2: ALL QR CODES PRINTABLE SHEET */}
          {mode === 'all' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-600">
                  พบอุปกรณ์ทั้งหมด {allEquipment.length} รายการ พร้อมพิมพ์
                </span>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>สั่งพิมพ์กระดาษ A4 (Print Sheet)</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[55vh] overflow-y-auto p-2">
                {allEquipment.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-white rounded-xl border border-slate-200 text-center flex flex-col items-center justify-between shadow-2xs hover:border-blue-300 transition-colors"
                  >
                    <p className="text-[10px] font-extrabold text-purple-700">FABLAB RMUTT</p>
                    <p className="text-xs font-bold text-slate-800 truncate w-full" title={item.name}>
                      {item.name}
                    </p>
                    {multiQRs[item.code] ? (
                      <img src={multiQRs[item.code]} alt={item.code} className="w-24 h-24 object-contain my-1" />
                    ) : (
                      <div className="w-24 h-24 bg-slate-100 rounded-lg animate-pulse" />
                    )}
                    <span className="font-mono text-xs font-black text-slate-900 tracking-wider">
                      ID: {item.code}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MODE 3: SCAN QR CODE */}
          {mode === 'scan' && (
            <div className="space-y-5">
              <div className="p-6 rounded-2xl bg-slate-900 text-white flex flex-col items-center justify-center text-center space-y-3 relative overflow-hidden">
                <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center text-blue-400 border border-white/20 animate-pulse">
                  <Camera className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">กล้องสแกน QR Code พร้อมใช้งาน</p>
                  <p className="text-xs text-slate-400 mt-0.5">นำป้าย QR Code ที่ติดบนตัวอุปกรณ์มาส่องหน้ากล้อง</p>
                </div>
                {/* Visual scanner line animation */}
                <div className="w-48 h-1 bg-gradient-to-r from-transparent via-blue-400 to-transparent animate-bounce mt-2" />
              </div>

              {/* Or manual input search */}
              <form onSubmit={handleManualScanSubmit} className="space-y-3 pt-2">
                <label className="block text-xs font-bold text-slate-700">
                  หรือพิมพ์รหัสอุปกรณ์ / สแกนผ่าน Barcode Reader ด้านล่าง
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    placeholder="ใส่รหัสอุปกรณ์ เช่น 001, 002..."
                    value={manualScanInput}
                    onChange={(e) => setManualScanInput(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>ค้นหา</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
