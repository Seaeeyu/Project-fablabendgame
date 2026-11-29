'use client';

import React, { useState, useEffect } from 'react';
import { 
  X, Printer, Download, QrCode, Scan, Camera, 
  Check, CheckSquare, Square, Search, Box, Boxes, 
  MapPin, Package, Eye, FileText
} from 'lucide-react';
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
  
  // สถานะการเลือกอุปกรณ์ที่ต้องการพิมพ์สติกเกอร์ QR Code
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [filterSearch, setFilterSearch] = useState('');

  // สร้างป้าย QR Code จากไอดีอุปกรณ์เดี่ยว (Direct ID QR Code)
  useEffect(() => {
    if (mode === 'single' && equipment) {
      const payload = equipment.code;
      QRCode.toDataURL(payload, { width: 260, margin: 1 })
        .then((url) => setSingleQR(url))
        .catch(() => setSingleQR(''));
    }
  }, [mode, equipment]);

  // สร้าง QR Code จากไอดีสำหรับอุปกรณ์ทั้งหมด
  useEffect(() => {
    if (mode === 'all' && allEquipment.length > 0) {
      // ค่าเริ่มต้น: เลือกทั้งหมดเพื่อให้ผู้ใช้กดเลือกเฉพาะที่ต้องการได้สะดวก
      setSelectedCodes(allEquipment.map((item) => item.code));

      const map: { [id: string]: string } = {};
      Promise.all(
        allEquipment.map(async (item) => {
          const payload = item.code;
          const url = await QRCode.toDataURL(payload, { width: 220, margin: 1 });
          map[item.code] = url;
        })
      ).then(() => setMultiQRs(map));
    }
  }, [mode, allEquipment]);

  if (!isOpen) return null;

  // กรองรายการอุปกรณ์ตามคำค้นหาใน modal
  const filteredEquipment = allEquipment.filter((item) => {
    if (!filterSearch.trim()) return true;
    const q = filterSearch.toLowerCase().trim();
    return (
      item.name.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.location && item.location.toLowerCase().includes(q))
    );
  });

  // ฟังก์ชันสลับการเลือกรายตัว
  const toggleSelect = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  // เลือกทั้งหมด / ยกเลิกทั้งหมด
  const handleSelectAll = () => {
    if (selectedCodes.length === allEquipment.length) {
      setSelectedCodes([]);
    } else {
      setSelectedCodes(allEquipment.map((item) => item.code));
    }
  };

  // รายการอุปกรณ์ที่ถูกเลือกพร้อมพิมพ์
  const printableItems = mode === 'single' && equipment
    ? [equipment]
    : allEquipment.filter((item) => selectedCodes.includes(item.code));

  // สั่งพิมพ์หน้ากระดาษสติกเกอร์
  const handlePrint = () => {
    if (printableItems.length === 0) {
      alert('กรุณาเลือกอุปกรณ์อย่างน้อย 1 รายการเพื่อพิมพ์ป้าย QR Code');
      return;
    }
    window.print();
  };

  // สั่งพิมพ์เฉพาะรายการเดี่ยวจากรายการรวม
  const handlePrintSingleItem = (item: EquipmentData) => {
    setSelectedCodes([item.code]);
    setTimeout(() => {
      window.print();
    }, 100);
  };

  const handleManualScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualScanInput.trim() && onScanned) {
      let code = manualScanInput.trim();
      try {
        const parsed = JSON.parse(code);
        if (parsed && parsed.code) {
          code = parsed.code;
        }
      } catch {
        // raw ID
      }
      onScanned(code);
      onClose();
    }
  };

  return (
    <>
      {/* สไตล์การพิมพ์ (@media print) ออกแบบตามตัวอย่างสติกเกอร์สำหรับติดอุปกรณ์ครุภัณฑ์เป๊ะๆ */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 8mm !important;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          body * {
            visibility: hidden !important;
          }
          #printable-sticker-sheet, #printable-sticker-sheet * {
            visibility: visible !important;
          }
          #printable-sticker-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            display: block !important;
          }
          .print-sticker-grid {
            display: grid !important;
            grid-template-columns: repeat(3, 1fr) !important;
            gap: 10mm 7mm !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }
          .print-sticker-label {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            border: 1.5px solid #000000 !important;
            border-radius: 14px !important;
            padding: 10px 8px 8px 8px !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            text-align: center !important;
            background: #ffffff !important;
            box-sizing: border-box !important;
            min-height: 52mm !important;
          }
        }
      `}</style>

      {/* 1. Modal โหมดปกติบนหน้าจอ (UI สำหรับเลือกและดูรายการ) */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden my-6">
          
          {/* Top Gradient Banner */}
          <div className="h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600" />

          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center shadow-xs">
                {mode === 'scan' ? <Scan className="w-5 h-5" /> : <QrCode className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {mode === 'scan'
                    ? 'สแกน QR Code อุปกรณ์'
                    : mode === 'all'
                    ? 'พิมพ์ป้ายสติกเกอร์ QR Code (เลือกรายการพิมพ์)'
                    : `ป้ายสติกเกอร์ QR Code: ${equipment?.name}`}
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  {mode === 'scan'
                    ? 'ใช้กล้องสแกนหรือพิมพ์รหัสอุปกรณ์เพื่อค้นหาและตรวจสอบ'
                    : 'พิมพ์สติกเกอร์ติดอุปกรณ์ (แสดง QR Code, ชื่ออุปกรณ์, ID) ตามมาตรฐานห้องปฏิบัติการ'}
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

          {/* Content Body */}
          <div className="p-6">
            
            {/* MODE 1: SINGLE QR */}
            {mode === 'single' && equipment && (
              <div className="flex flex-col items-center justify-center text-center space-y-4 py-4">
                {/* สติกเกอร์ตัวอย่างตามภาพอ้างอิงเป๊ะๆ (แสดงแค่ QR code, ชื่อ, ID) */}
                <div className="p-4 bg-white rounded-2xl border-2 border-slate-900 shadow-md flex flex-col items-center w-56">
                  {singleQR ? (
                    <img src={singleQR} alt="QR Code" className="w-40 h-40 object-contain" />
                  ) : (
                    <div className="w-40 h-40 bg-slate-100 animate-pulse rounded-xl" />
                  )}
                  <div className="mt-2.5 text-center w-full">
                    <p className="text-xs font-black text-slate-900 truncate">{equipment.name}</p>
                    <p className="font-mono text-xs font-black text-slate-900 mt-0.5">
                      ID:{equipment.code}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-md shadow-blue-500/25 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>สั่งพิมพ์สติกเกอร์</span>
                  </button>
                  {singleQR && (
                    <a
                      href={singleQR}
                      download={`QR_${equipment.code}_${equipment.name}.png`}
                      className="px-5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all flex items-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      <span>ดาวน์โหลดไฟล์รูป</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* MODE 2: ALL QR CODES PRINTABLE SHEET - เลือกรายการได้ + เรียงลงมา */}
            {mode === 'all' && (
              <div className="space-y-4">
                
                {/* Control Bar: สถิติการเลือก + ค้นหา + ปุ่มพิมพ์เฉพาะรายการที่เลือก */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:border-blue-500 text-xs font-bold text-slate-700 transition-all cursor-pointer shadow-2xs"
                    >
                      {selectedCodes.length === allEquipment.length ? (
                        <CheckSquare className="w-4 h-4 text-blue-600" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                      <span>
                        {selectedCodes.length === allEquipment.length ? 'ยกเลิกทั้งหมด' : 'เลือกทั้งหมด'}
                      </span>
                    </button>

                    <span className="text-xs font-extrabold text-slate-600">
                      เลือกแล้ว <span className="text-blue-600 font-black">{selectedCodes.length}</span> จาก {allEquipment.length} รายการ
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Search filter within list */}
                    <div className="relative flex-1 sm:w-48">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="ค้นหาอุปกรณ์..."
                        value={filterSearch}
                        onChange={(e) => setFilterSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    {/* ปุ่มสั่งพิมพ์เฉพาะที่เลือก */}
                    <button
                      type="button"
                      onClick={handlePrint}
                      disabled={selectedCodes.length === 0}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-black shadow-md shadow-blue-500/25 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                    >
                      <Printer className="w-4 h-4" />
                      <span>สั่งพิมพ์สติกเกอร์ที่เลือก ({selectedCodes.length})</span>
                    </button>
                  </div>
                </div>

                {/* Vertical List: รูปแบบเรียงลงมาตามที่ผู้ใช้สั่ง */}
                <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
                  {filteredEquipment.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-xs font-medium bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      ไม่พบอุปกรณ์ที่ตรงกับการค้นหา
                    </div>
                  ) : (
                    filteredEquipment.map((item) => {
                      const isSelected = selectedCodes.includes(item.code);
                      const qrImage = multiQRs[item.code];

                      return (
                        <div
                          key={item.id}
                          onClick={() => toggleSelect(item.code)}
                          className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                            isSelected
                              ? 'bg-blue-50/50 border-blue-400 shadow-xs ring-1 ring-blue-300/60'
                              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                          }`}
                        >
                          {/* ซ้าย: Checkbox + รูปภาพอุปกรณ์ + ข้อมูลชื่อ/รหัส/สถานที่ */}
                          <div className="flex items-center gap-3.5 min-w-0">
                            {/* Checkbox เลือก */}
                            <div className="shrink-0 text-slate-400">
                              {isSelected ? (
                                <CheckSquare className="w-5 h-5 text-blue-600" />
                              ) : (
                                <Square className="w-5 h-5 text-slate-300 hover:text-slate-500" />
                              )}
                            </div>

                            {/* รูปภาพอุปกรณ์ */}
                            <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-slate-400">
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

                            {/* ข้อมูลอุปกรณ์ */}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-black text-slate-900 text-xs sm:text-sm">
                                  {item.name}
                                </p>
                                {item.item_type === 'ครุภัณฑ์' ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    <Box className="w-3 h-3" />
                                    ครุภัณฑ์
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-200">
                                    <Boxes className="w-3 h-3" />
                                    เบิกจ่าย
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 flex-wrap">
                                <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                  ID: {item.code}
                                </span>
                                <span>•</span>
                                <span className="text-slate-600 font-medium">{item.category}</span>
                                {item.location && (
                                  <>
                                    <span>•</span>
                                    <span className="flex items-center gap-0.5 text-slate-500">
                                      <MapPin className="w-3 h-3 text-red-400" />
                                      {item.location}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* ขวา: ตัวอย่างสติกเกอร์ขนาดกะทัดรัด (QR Code + ชื่อ + ID) ตรงตามที่ขอ */}
                          <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <div className="p-2 bg-white rounded-xl border border-slate-300 shadow-2xs text-center w-24 flex flex-col items-center">
                              {qrImage ? (
                                <img
                                  src={qrImage}
                                  alt={item.code}
                                  className="w-16 h-16 object-contain"
                                />
                              ) : (
                                <div className="w-16 h-16 bg-slate-100 rounded-lg animate-pulse" />
                              )}
                              <p className="text-[9px] font-bold text-slate-800 truncate w-full mt-1">
                                {item.name}
                              </p>
                              <p className="font-mono text-[8px] font-bold text-slate-600">
                                ID:{item.code}
                              </p>
                            </div>

                            <div className="flex flex-col gap-1.5">
                              {qrImage && (
                                <a
                                  href={qrImage}
                                  download={`QR_${item.code}_${item.name}.png`}
                                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 hover:text-blue-600 transition-colors shadow-2xs"
                                  title="ดาวน์โหลด QR Code เป็นไฟล์ภาพ PNG"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => handlePrintSingleItem(item)}
                                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 hover:text-blue-600 transition-colors shadow-2xs cursor-pointer"
                                title="สั่งพิมพ์เฉพาะป้ายนี้"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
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
                  <div className="w-48 h-1 bg-gradient-to-r from-transparent via-blue-400 to-transparent animate-bounce mt-2" />
                </div>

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

      {/* 2. เฉพาะส่วนที่พิมพ์ (Print-Only Container: #printable-sticker-sheet) */}
      {/* ออกแบบตามภาพอ้างอิงเป๊ะๆ: กริด 3 คอลัมน์ แผ่นสติกเกอร์มุมมน แสดงแค่ QR Code, ชื่ออุปกรณ์, ID */}
      <div id="printable-sticker-sheet" className="hidden">
        <div className="print-sticker-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10mm 7mm', width: '100%' }}>
          {printableItems.map((item) => {
            const qrImage = (mode === 'single' && equipment) ? singleQR : multiQRs[item.code];
            return (
              <div
                key={item.id || item.code}
                className="print-sticker-label"
                style={{
                  border: '1.5px solid #000000',
                  borderRadius: '14px',
                  padding: '10px 8px 8px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  backgroundColor: '#ffffff',
                  boxSizing: 'border-box',
                  minHeight: '52mm',
                  pageBreakInside: 'avoid',
                  breakInside: 'avoid',
                }}
              >
                {/* 1. QR Code */}
                {qrImage ? (
                  <img
                    src={qrImage}
                    alt={item.code}
                    style={{
                      width: '120px',
                      height: '120px',
                      objectFit: 'contain',
                      display: 'block',
                      margin: '0 auto',
                    }}
                  />
                ) : (
                  <div style={{ width: '120px', height: '120px', backgroundColor: '#f1f5f9' }} />
                )}

                {/* 2. ชื่ออุปกรณ์ */}
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 'bold',
                    color: '#000000',
                    marginTop: '6px',
                    lineHeight: '1.25',
                    maxHeight: '2.5em',
                    overflow: 'hidden',
                    textAlign: 'center',
                    width: '100%',
                    fontFamily: 'sans-serif',
                  }}
                >
                  {item.name}
                </div>

                {/* 3. ID */}
                <div
                  style={{
                    fontSize: '10px',
                    fontWeight: 'bold',
                    fontFamily: 'monospace',
                    color: '#000000',
                    marginTop: '3px',
                    textAlign: 'center',
                    width: '100%',
                    letterSpacing: '0.02em',
                  }}
                >
                  ID:{item.code}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
