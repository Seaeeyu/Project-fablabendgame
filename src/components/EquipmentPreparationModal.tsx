'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X, QrCode, Scan, Camera, CheckCircle2, AlertCircle, Clock,
  Package, MapPin, Plus, Minus, RotateCcw, Check, Sparkles,
  Box, Boxes, Hash, Save, ShieldCheck, CameraOff
} from 'lucide-react';
import { BorrowRequestRecord, BorrowRequestItemDetail } from './EquipmentReservationView';

interface EquipmentPreparationModalProps {
  isOpen: boolean;
  request: BorrowRequestRecord | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export default function EquipmentPreparationModal({
  isOpen,
  request,
  onClose,
  onSaved,
}: EquipmentPreparationModalProps) {
  const [items, setItems] = useState<BorrowRequestItemDetail[]>([]);
  // เก็บจำนวนที่สแกนแล้วของแต่ละรายการ โดยใช้ key เป็น code หรือ equipment_id
  const [scannedMap, setScannedMap] = useState<Record<string, number>>({});

  // สถานะการสแกน QR Code (ระบุแถวเป้าหมาย หรือ null = สแกนอัตโนมัติทุกรายการ)
  const [activeScanTarget, setActiveScanTarget] = useState<BorrowRequestItemDetail | null>(null);
  const [isScannerPopupOpen, setIsScannerPopupOpen] = useState(false);

  // ระบบใส่จำนวนตัวคูณก่อนสแกน: เช่น กด 12 -> ปุ่ม × จำนวน -> สแกนครั้งเดียว
  const [qtyDraft, setQtyDraft] = useState<string>('1');
  const [lockedMultiplier, setLockedMultiplier] = useState<number>(1);
  const [isMultiplierLocked, setIsMultiplierLocked] = useState<boolean>(false);

  // ช่องรับค่าจากการสแกน QR Code (รองรับทั้งเครื่องยิง 2D Scanner / พิมพ์รหัส / กล้อง)
  const [scanCodeInput, setScanCodeInput] = useState('');
  const [scanFeedback, setScanFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  // สถานะกล้องสแกนสด (WebRTC + BarcodeDetector หากเบราว์เซอร์รองรับ)
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  const [saving, setSaving] = useState(false);

  const getItemKey = (it: BorrowRequestItemDetail, idx?: number) => {
    if (it.code) return String(it.code).trim();
    if (it.equipment_id) return `ID_${it.equipment_id}`;
    return `IDX_${idx ?? 0}`;
  };

  // โหลดรายการอุปกรณ์และจำนวนที่เคยสแกนค้างไว้เมื่อเปิดหน้าต่าง
  useEffect(() => {
    if (!isOpen || !request) return;

    let parsedItems: BorrowRequestItemDetail[] = [];
    if (request.items_json) {
      try {
        const p = JSON.parse(request.items_json);
        if (Array.isArray(p) && p.length > 0) {
          parsedItems = p;
        }
      } catch {
        // fallback below
      }
    }

    if (parsedItems.length === 0) {
      parsedItems = [
        {
          equipment_id: request.equipment_id,
          code: request.equipment_code,
          name: request.equipment_name,
          quantity: request.quantity || 1,
          unit: 'ชิ้น',
        },
      ];
    }

    setItems(parsedItems);

    // โหลดจำนวนที่เคยสแกนบันทึกไว้ (ถ้ามี)
    const initialMap: Record<string, number> = {};
    parsedItems.forEach((it, idx) => {
      initialMap[getItemKey(it, idx)] = 0;
    });

    if (request.prepared_items_json) {
      try {
        const saved = JSON.parse(request.prepared_items_json);
        if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
          Object.keys(saved).forEach((k) => {
            const val = Number(saved[k]);
            if (!isNaN(val) && val >= 0) {
              initialMap[k] = val;
            }
          });
        }
      } catch {
        // ignore invalid json
      }
    } else if (request.prep_status === 'READY') {
      // กรณีเคยยืนยันจัดเตรียมครบแล้วทั้งหมด
      parsedItems.forEach((it, idx) => {
        initialMap[getItemKey(it, idx)] = it.quantity;
      });
    }

    setScannedMap(initialMap);
    setScanFeedback(null);
    setQtyDraft('1');
    setLockedMultiplier(1);
    setIsMultiplierLocked(false);
    setScanCodeInput('');
    setActiveScanTarget(null);
    setIsScannerPopupOpen(false);
  }, [isOpen, request]);

  // ปิดกล้องเมื่อปิดหน้าต่าง
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen || !isScannerPopupOpen) {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen, isScannerPopupOpen]);

  // เปิดกล้องสแกน QR Code
  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('เบราว์เซอร์ไม่รองรับการเข้าถึงกล้อง กรุณาใช้ช่องยิงสแกนเนอร์ด้านล่าง');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setIsCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);
    } catch {
      setCameraError('ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตการเข้าถึงกล้อง หรือใช้เครื่องสแกน/กรอกรหัสด้านล่าง');
    }
  };

  // ตรวจจับ QR Code อัตโนมัติจากวิดีโอด้วย BarcodeDetector (ถ้าเบราว์เซอร์รองรับ)
  useEffect(() => {
    if (!isCameraActive) return;
    const WinBarcodeDetector = (window as any).BarcodeDetector;
    if (!WinBarcodeDetector) return;

    let cancelled = false;
    const detector = new WinBarcodeDetector({ formats: ['qr_code', 'code_128', 'ean_13'] });

    const interval = setInterval(async () => {
      if (cancelled || !videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const barcodes = await detector.detect(videoRef.current);
        if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
          processRawScan(barcodes[0].rawValue);
        }
      } catch {
        // ignore detection frame error
      }
    }, 450);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  });

  if (!isOpen || !request) return null;

  // แปลงข้อความที่สแกนได้ให้เป็นรหัสอุปกรณ์ (รองรับ "001", "ID:001", JSON {"code":"001"}, และรูปแบบ "12*001" หรือ "12x001")
  const extractScanPayload = (raw: string): { code: string; inlineQty?: number } => {
    let text = raw.trim();
    let inlineQty: number | undefined;

    // รองรับการพิมพ์ เช่น "12*002" หรือ "12x002" ในช่องสแกนครั้งเดียว
    const multMatch = text.match(/^(\d+)\s*[*xX×]\s*(.+)$/);
    if (multMatch) {
      const q = parseInt(multMatch[1], 10);
      if (q > 0) inlineQty = q;
      text = multMatch[2].trim();
    }

    // รองรับ JSON payload
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.code) {
        return { code: String(parsed.code).trim(), inlineQty };
      }
    } catch {
      // not JSON
    }

    // รองรับ "ID:001" บนป้ายสติกเกอร์
    if (text.toUpperCase().startsWith('ID:')) {
      text = text.slice(3).trim();
    }

    return { code: text, inlineQty };
  };

  // กดปุ่ม "× จำนวน" เพื่อล็อกจำนวนก่อนสแกนครั้งเดียว
  const handleLockMultiplier = (customQty?: number) => {
    const parsed = customQty !== undefined ? customQty : parseInt(qtyDraft, 10);
    if (isNaN(parsed) || parsed < 1) {
      setScanFeedback({ type: 'error', text: 'กรุณาระบุจำนวนที่ต้องการคูณอย่างน้อย 1 ชิ้น' });
      return;
    }
    setQtyDraft(String(parsed));
    setLockedMultiplier(parsed);
    setIsMultiplierLocked(true);
    setScanFeedback({
      type: 'success',
      text: `ล็อกตัวคูณ ×${parsed} ชิ้นแล้ว — สแกน QR Code อุปกรณ์ได้เลย!`,
    });
    setTimeout(() => {
      scanInputRef.current?.focus();
    }, 50);
  };

  // ประมวลผลการสแกน QR Code
  const processRawScan = (rawValue: string) => {
    if (!rawValue.trim()) return;
    const { code, inlineQty } = extractScanPayload(rawValue);

    // คำนวณจำนวนที่จะบวกในรอบสแกนนี้:
    // 1. ถ้าระบุ 12*001 มาในช่องสแกน ใช้ 12
    // 2. ถ้ากดล็อกปุ่ม "× จำนวน" ไว้ ใช้ lockedMultiplier
    // 3. ถ้าพิมพ์ตัวเลขค้างไว้ในช่องจำนวน (เช่น พิมพ์ 12 แล้วกดสแกนเลย) ก็ใช้ค่าใน qtyDraft ได้ทันที!
    const draftNum = parseInt(qtyDraft, 10);
    const qtyToAdd = inlineQty ?? (isMultiplierLocked ? lockedMultiplier : (!isNaN(draftNum) && draftNum > 0 ? draftNum : 1));

    // ค้นหาอุปกรณ์ในรายการ
    const matchedIdx = items.findIndex((it) => {
      const itemCode = (it.code || '').trim().toLowerCase();
      const scannedLower = code.toLowerCase();
      return (
        itemCode === scannedLower ||
        String(it.equipment_id) === scannedLower ||
        (itemCode.replace(/^0+/, '') !== '' &&
          itemCode.replace(/^0+/, '') === scannedLower.replace(/^0+/, ''))
      );
    });

    if (matchedIdx === -1) {
      setScanFeedback({
        type: 'error',
        text: `ไม่พบอุปกรณ์รหัส "${code}" ในใบคำขอยืมรายการนี้! โปรดตรวจสอบอุปกรณ์อีกครั้ง`,
      });
      setScanCodeInput('');
      return;
    }

    const matchedItem = items[matchedIdx];

    // ถ้าเปิดสแกนเจาะจงแถวใดแถวหนึ่งอยู่ ต้องตรงกับแถวที่กดสแกน
    if (activeScanTarget) {
      const targetKey = getItemKey(activeScanTarget);
      const matchedKey = getItemKey(matchedItem, matchedIdx);
      if (targetKey !== matchedKey) {
        setScanFeedback({
          type: 'error',
          text: `รหัส QR (${code} - ${matchedItem.name}) ไม่ตรงกับรายการที่เลือกสแกน (${activeScanTarget.code || ''} ${activeScanTarget.name})!`,
        });
        setScanCodeInput('');
        return;
      }
    }

    const key = getItemKey(matchedItem, matchedIdx);
    const currentScanned = scannedMap[key] || 0;
    const requiredQty = matchedItem.quantity;

    if (currentScanned >= requiredQty) {
      setScanFeedback({
        type: 'warning',
        text: `"${matchedItem.name}" สแกนครบถ้วนแล้ว (${requiredQty}/${requiredQty} ${matchedItem.unit || 'ชิ้น'})`,
      });
      setScanCodeInput('');
      return;
    }

    const newScanned = Math.min(requiredQty, currentScanned + qtyToAdd);
    const actuallyAdded = newScanned - currentScanned;

    setScannedMap((prev) => ({
      ...prev,
      [key]: newScanned,
    }));

    const isNowComplete = newScanned >= requiredQty;
    if (currentScanned + qtyToAdd > requiredQty) {
      setScanFeedback({
        type: 'warning',
        text: `สแกน "${matchedItem.name}" เพิ่ม +${actuallyAdded} (ต้องการสูงสุด ${requiredQty} ${matchedItem.unit || 'ชิ้น'}) — ครบตามจำนวนแล้ว!`,
      });
    } else if (isNowComplete) {
      setScanFeedback({
        type: 'success',
        text: `สแกน "${matchedItem.name}" (+${actuallyAdded}) ครบถ้วน ${newScanned}/${requiredQty} ${matchedItem.unit || 'ชิ้น'} แล้ว!`,
      });
    } else {
      setScanFeedback({
        type: 'warning',
        text: `สแกน "${matchedItem.name}" (+${actuallyAdded}) แล้ว ${newScanned}/${requiredQty} ${matchedItem.unit || 'ชิ้น'} (ยังขาดอีก ${requiredQty - newScanned} ${matchedItem.unit || 'ชิ้น'})`,
      });
    }

    // รีเซ็ตตัวคูณกลับเป็น 1 หลังสแกนสำเร็จ
    setScanCodeInput('');
    setQtyDraft('1');
    setLockedMultiplier(1);
    setIsMultiplierLocked(false);

    // หากเปิด popup สแกนเฉพาะแถว และแถวนั้นครบจำนวนแล้ว ปิด popup สแกนให้อัตโนมัติหลังหน่วงสั้นๆ
    if (activeScanTarget && isNowComplete) {
      setTimeout(() => {
        setIsScannerPopupOpen(false);
        setActiveScanTarget(null);
      }, 650);
    }
  };

  const handleScanFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    processRawScan(scanCodeInput);
  };

  // ปรับแก้จำนวนภายหลังสแกน (รองรับ "สแกนก่อนแล้วค่อยแก้จำนวน")
  const handleAdjustScannedQty = (key: string, maxQty: number, newVal: number) => {
    const clamped = Math.max(0, Math.min(maxQty, newVal));
    setScannedMap((prev) => ({
      ...prev,
      [key]: clamped,
    }));
  };

  // เปิดหน้าต่างสแกนสำหรับอุปกรณ์แถวนั้นๆ (ปุ่มสแกนด้านหลังลิสต์อุปกรณ์)
  const openRowScanner = (item: BorrowRequestItemDetail, currentScanned: number) => {
    const remaining = Math.max(1, item.quantity - currentScanned);
    setActiveScanTarget(item);
    setQtyDraft('1');
    setLockedMultiplier(1);
    setIsMultiplierLocked(false);
    setScanCodeInput('');
    setScanFeedback(null);
    setIsScannerPopupOpen(true);
    setTimeout(() => {
      scanInputRef.current?.focus();
    }, 80);
    void remaining;
  };

  // คำนวณภาพรวมการจัดเตรียมทั้งหมด
  const totalRequiredUnits = items.reduce((sum, it) => sum + it.quantity, 0);
  const totalScannedUnits = items.reduce((sum, it, idx) => sum + (scannedMap[getItemKey(it, idx)] || 0), 0);
  const completedItemCount = items.filter((it, idx) => (scannedMap[getItemKey(it, idx)] || 0) >= it.quantity).length;
  const isAllComplete = items.length > 0 && completedItemCount === items.length;
  const hasAnyScanned = totalScannedUnits > 0;

  // บันทึกการจัดเตรียมลงฐานข้อมูล
  const handleSavePreparation = async (markReady: boolean) => {
    if (markReady && !isAllComplete) {
      setScanFeedback({
        type: 'error',
        text: 'กรุณาสแกนยืนยันอุปกรณ์ให้ครบถ้วนทุกรายการ (เป็นสีเขียวทั้งหมด) ก่อนกดยืนยันเสร็จสิ้น',
      });
      return;
    }

    setSaving(true);
    try {
      const nextPrepStatus: 'NONE' | 'PARTIAL' | 'READY' = markReady
        ? 'READY'
        : hasAnyScanned
        ? 'PARTIAL'
        : 'NONE';

      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'PREPARE',
          request_id: request.id,
          prep_status: nextPrepStatus,
          prepared_items: scannedMap,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถบันทึกการจัดเตรียมอุปกรณ์ได้');

      onSaved(
        markReady
          ? `จัดเตรียมอุปกรณ์คำขอ "${request.title || request.request_no}" ครบถ้วนทุกชิ้นแล้ว พร้อมส่งมอบให้นักศึกษา`
          : `บันทึกความคืบหน้าการจัดเตรียม (${totalScannedUnits}/${totalRequiredUnits} ชิ้น) เรียบร้อยแล้ว`
      );
      onClose();
    } catch (err: any) {
      setScanFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/65 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden my-auto">
        {/* Top Color Bar ตามสถานะภาพรวม */}
        <div
          className={`h-2.5 shrink-0 transition-colors duration-300 ${
            isAllComplete
              ? 'bg-emerald-500'
              : hasAnyScanned
              ? 'bg-orange-500'
              : 'bg-red-500'
          }`}
        />

        {/* 1. Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start sm:items-center justify-between gap-4 bg-slate-50/80 shrink-0">
          <div className="flex items-start sm:items-center gap-3.5">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border shadow-xs transition-colors ${
                isAllComplete
                  ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                  : hasAnyScanned
                  ? 'bg-orange-100 text-orange-700 border-orange-300'
                  : 'bg-blue-600 text-white border-blue-700'
              }`}
            >
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-base sm:text-xl font-black text-slate-900">
                  จัดเตรียมอุปกรณ์ & สแกนยืนยัน QR Code
                </h3>
                <span className="px-2.5 py-0.5 rounded-lg bg-slate-200/80 text-slate-700 font-mono text-xs font-extrabold">
                  {request.request_no}
                </span>
              </div>
              <p className="text-xs text-slate-600 font-semibold mt-0.5">
                รายการ: <span className="text-slate-900 font-extrabold">{request.title || request.equipment_name}</span> • ผู้ยืม:{' '}
                <span className="text-blue-700 font-bold">{request.user_name} ({request.user_student_id})</span> • นัดรับ:{' '}
                <span className="font-bold text-slate-800">{request.borrow_date}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-full transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. แถบสรุปสถานะสี + แผงยิงสแกนด่วนแบบใส่จำนวนคูณ (POS Multiplier Bar) */}
        <div className="px-6 py-4 bg-white border-b border-slate-200 space-y-3.5 shrink-0">
          {/* คำอธิบายสถานะสี + Progress รวม */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                สีแดง = ยังไม่สแกน
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                สีส้ม = สแกนแล้วยังไม่ครบ
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                สีเขียว = สแกนครบตามจำนวน
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-xs font-extrabold text-slate-700">
                  จัดเตรียมครบแล้ว{' '}
                  <span className={isAllComplete ? 'text-emerald-600' : 'text-blue-600'}>
                    {completedItemCount}/{items.length} รายการ
                  </span>{' '}
                  ({totalScannedUnits}/{totalRequiredUnits} ชิ้น)
                </span>
              </div>
              <div className="w-28 h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                <div
                  className={`h-full transition-all duration-300 ${
                    isAllComplete
                      ? 'bg-emerald-500'
                      : hasAnyScanned
                      ? 'bg-orange-500'
                      : 'bg-red-500'
                  }`}
                  style={{
                    width: `${totalRequiredUnits > 0 ? Math.round((totalScannedUnits / totalRequiredUnits) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* แถบใส่จำนวน × สแกนครั้งเดียว (Quick POS Batch Scan Bar) */}
          <form
            onSubmit={handleScanFormSubmit}
            className="p-3.5 rounded-2xl bg-slate-900 text-white flex flex-col lg:flex-row items-stretch lg:items-center gap-3 shadow-inner"
          >
            {/* ขั้นที่ 1: ใส่จำนวน + ปุ่ม × จำนวน */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 gap-1.5">
                <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">จำนวน:</span>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={qtyDraft}
                  onChange={(e) => {
                    setQtyDraft(e.target.value);
                    setIsMultiplierLocked(false);
                  }}
                  className="w-14 text-center bg-slate-950 border border-slate-700 rounded-lg py-1 text-sm font-black text-amber-300 focus:outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="button"
                onClick={() => handleLockMultiplier()}
                className={`px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                  isMultiplierLocked
                    ? 'bg-amber-400 text-slate-950 shadow-sm ring-2 ring-amber-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700'
                }`}
                title="กดปุ่ม × จำนวน เพื่อล็อกตัวคูณสำหรับการสแกนครั้งถัดไป"
              >
                <span>× จำนวน</span>
                {isMultiplierLocked && <span>({lockedMultiplier})</span>}
              </button>
            </div>

            {/* ขั้นที่ 2: ช่องยิงสแกน QR Code (หรือพิมพ์ 12*001) */}
            <div className="relative flex-1 flex items-center gap-2">
              <div className="relative flex-1">
                <Scan className="w-4 h-4 text-blue-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={scanCodeInput}
                  onChange={(e) => setScanCodeInput(e.target.value)}
                  placeholder="ยิงเครื่องสแกน QR Code ที่นี่ หรือพิมพ์รหัส เช่น 001 (หรือ 12*001)..."
                  className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs sm:text-sm font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black transition-all cursor-pointer shrink-0 flex items-center gap-1.5 shadow-sm"
              >
                <QrCode className="w-4 h-4" />
                <span>สแกนยืนยัน</span>
              </button>
            </div>
          </form>

          {/* แจ้งเตือนผลการสแกนล่าสุด */}
          {scanFeedback && (
            <div
              className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in duration-150 ${
                scanFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : scanFeedback.type === 'warning'
                  ? 'bg-orange-50 border-orange-300 text-orange-800'
                  : 'bg-red-50 border-red-300 text-red-800'
              }`}
            >
              <div className="flex items-center gap-2">
                {scanFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : scanFeedback.type === 'warning' ? (
                  <Clock className="w-4 h-4 text-orange-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{scanFeedback.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setScanFeedback(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* 3. ลิสต์รายการอุปกรณ์ในใบคำขอ (เปลี่ยนสี แดง / ส้ม / เขียว ตามสถานะการสแกน) */}
        <div className="p-6 overflow-y-auto flex-1 space-y-3.5 bg-slate-50/50">
          {items.map((item, idx) => {
            const key = getItemKey(item, idx);
            const scanned = scannedMap[key] || 0;
            const reqQty = item.quantity;
            const unit = item.unit || 'ชิ้น';

            // สถานะ 3 สีตามเงื่อนไข:
            // 1. ยังไม่สแกน (scanned === 0) -> สีแดง (Red)
            // 2. สแกนแล้วแต่ยังไม่ครบ (0 < scanned < reqQty) -> สีส้ม (Orange)
            // 3. สแกนครบถ้วนตรงตามจำนวน (scanned >= reqQty) -> สีเขียว (Green)
            const stateColor: 'RED' | 'ORANGE' | 'GREEN' =
              scanned === 0 ? 'RED' : scanned < reqQty ? 'ORANGE' : 'GREEN';

            const cardClasses =
              stateColor === 'GREEN'
                ? 'bg-emerald-50/95 border-2 border-emerald-400 shadow-xs'
                : stateColor === 'ORANGE'
                ? 'bg-orange-50/95 border-2 border-orange-400 shadow-xs'
                : 'bg-red-50/95 border-2 border-red-300 shadow-xs';

            const statusBadgeClasses =
              stateColor === 'GREEN'
                ? 'bg-emerald-600 text-white'
                : stateColor === 'ORANGE'
                ? 'bg-orange-500 text-white'
                : 'bg-red-600 text-white';

            const statusLabel =
              stateColor === 'GREEN'
                ? 'สแกนครบถ้วน'
                : stateColor === 'ORANGE'
                ? `ยังไม่ครบ (ขาด ${reqQty - scanned} ${unit})`
                : 'ยังไม่สแกน';

            const progressPercent = reqQty > 0 ? Math.min(100, Math.round((scanned / reqQty) * 100)) : 0;

            return (
              <div
                key={key}
                className={`rounded-2xl p-4 transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-4 ${cardClasses}`}
              >
                {/* ฝั่งซ้าย: ข้อมูลอุปกรณ์ + ป้ายสถานะสี แดง/ส้ม/เขียว */}
                <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                  {/* รูปภาพอุปกรณ์ */}
                  <div
                    className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 overflow-hidden bg-white ${
                      stateColor === 'GREEN'
                        ? 'border-emerald-300'
                        : stateColor === 'ORANGE'
                        ? 'border-orange-300'
                        : 'border-red-300'
                    }`}
                  >
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <Package
                        className={`w-6 h-6 ${
                          stateColor === 'GREEN'
                            ? 'text-emerald-600'
                            : stateColor === 'ORANGE'
                            ? 'text-orange-500'
                            : 'text-red-500'
                        }`}
                      />
                    )}
                  </div>

                  {/* ชื่อ รหัส สถานที่จัดเก็บ และหลอดความคืบหน้า */}
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-slate-900 text-sm sm:text-base">
                        {item.name}
                      </span>

                      <span className="px-2 py-0.5 rounded-md bg-white/90 border border-slate-300 text-slate-800 font-mono text-xs font-extrabold">
                        รหัส: {item.code || '-'}
                      </span>

                      {item.item_type && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/80 text-slate-700 border border-slate-200">
                          {item.item_type === 'ครุภัณฑ์' ? (
                            <Box className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <Boxes className="w-3 h-3 text-blue-600" />
                          )}
                          {item.item_type}
                        </span>
                      )}

                      {/* Badge แสดงสถานะสีชัดเจน */}
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black shadow-2xs ${statusBadgeClasses}`}>
                        {stateColor === 'GREEN' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : stateColor === 'ORANGE' ? (
                          <Clock className="w-3.5 h-3.5" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5" />
                        )}
                        <span>{statusLabel}</span>
                      </span>
                    </div>

                    {item.location && (
                      <p className="text-xs text-slate-600 font-semibold flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>จุดจัดเก็บ: {item.location}</span>
                      </p>
                    )}

                    {/* Progress bar รายชิ้น */}
                    <div className="w-full max-w-sm h-2 bg-white/80 rounded-full overflow-hidden border border-black/10">
                      <div
                        className={`h-full transition-all duration-300 ${
                          stateColor === 'GREEN'
                            ? 'bg-emerald-500'
                            : stateColor === 'ORANGE'
                            ? 'bg-orange-500'
                            : 'bg-red-500'
                        }`}
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* ฝั่งขวา (ด้านหลังของลิสต์อุปกรณ์): ตัวนับจำนวน + แก้ไขจำนวนหลังสแกน + ปุ่มสแกน QR Code */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2.5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-black/5">
                  {/* ตัวแสดงจำนวนที่สแกนแล้ว / จำนวนที่ขอเบิก (และแก้จำนวนได้หลังสแกนแล้ว) */}
                  <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-300 shadow-2xs">
                    {scanned > 0 && (
                      <button
                        type="button"
                        onClick={() => handleAdjustScannedQty(key, reqQty, scanned - 1)}
                        title="ลดจำนวน"
                        className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <div className="px-1.5 text-center min-w-[70px]">
                      {scanned > 0 ? (
                        <div className="flex items-baseline justify-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={reqQty}
                            value={scanned}
                            onChange={(e) =>
                              handleAdjustScannedQty(key, reqQty, parseInt(e.target.value, 10) || 0)
                            }
                            title="แก้ไขจำนวนที่จัดเตรียม"
                            className={`w-11 text-center font-black text-base bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                              stateColor === 'GREEN'
                                ? 'text-emerald-700'
                                : 'text-orange-600'
                            }`}
                          />
                          <span className="text-xs font-bold text-slate-500">
                            / {reqQty} {unit}
                          </span>
                        </div>
                      ) : (
                        <span className="text-sm font-black text-red-600">
                          0 / {reqQty} {unit}
                        </span>
                      )}
                    </div>

                    {scanned > 0 && scanned < reqQty && (
                      <button
                        type="button"
                        onClick={() => handleAdjustScannedQty(key, reqQty, scanned + 1)}
                        title="เพิ่มจำนวน"
                        className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* ปุ่มสแกน QR Code ประจำแถวด้านหลังอุปกรณ์ */}
                  {stateColor !== 'GREEN' ? (
                    <button
                      type="button"
                      onClick={() => openRowScanner(item, scanned)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black text-white shadow-sm transition-all active:scale-95 cursor-pointer ${
                        stateColor === 'ORANGE'
                          ? 'bg-orange-600 hover:bg-orange-700 shadow-orange-500/20'
                          : 'bg-slate-900 hover:bg-blue-700 shadow-slate-900/20'
                      }`}
                    >
                      <QrCode className="w-4 h-4" />
                      <span>{stateColor === 'ORANGE' ? 'สแกนเพิ่ม' : 'สแกน QR'}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black shadow-xs">
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>ครบแล้ว</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdjustScannedQty(key, reqQty, 0)}
                        title="ล้างค่าเพื่อสแกนใหม่"
                        className="p-2 rounded-xl bg-white/90 hover:bg-white text-slate-500 hover:text-red-600 border border-emerald-300 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 4. Modal Footer */}
        <div className="px-6 py-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="text-xs font-bold">
            {isAllComplete ? (
              <span className="text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                อุปกรณ์ทุกรายการสแกนครบถ้วน (สีเขียวทั้งหมด) พร้อมยืนยันการจัดเตรียม!
              </span>
            ) : (
              <span className="text-slate-500">
                สแกนอุปกรณ์ให้ครบทุกชิ้นจนเป็นสีเขียวทั้งหมดเพื่อยืนยันการจัดเตรียม (หรือกดบันทึกค้างไว้ก่อนได้)
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>

            {!isAllComplete && hasAnyScanned && (
              <button
                type="button"
                onClick={() => handleSavePreparation(false)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-100 hover:bg-orange-200 text-orange-800 border border-orange-300 text-xs font-black transition-all cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>บันทึกค้างไว้ ({totalScannedUnits}/{totalRequiredUnits})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSavePreparation(true)}
              disabled={saving || !isAllComplete}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-xs sm:text-sm font-black shadow-md shadow-emerald-500/20 disabled:shadow-none transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {saving
                  ? 'กำลังบันทึก...'
                  : isAllComplete
                  ? 'ยืนยันจัดเตรียมครบถ้วน'
                  : `ยังสแกนไม่ครบ (${completedItemCount}/${items.length} รายการ)`}
              </span>
            </button>
          </div>
        </div>

        {/* 5. หน้าต่างย่อยเมื่อกดปุ่ม "สแกน QR" ด้านหลังอุปกรณ์แต่ละรายการ (รองรับ กดตัวเลข -> × จำนวน -> สแกน + กล้องสด) */}
        {isScannerPopupOpen && activeScanTarget && (() => {
          const targetKey = getItemKey(activeScanTarget);
          const currentScanned = scannedMap[targetKey] || 0;
          const remainingQty = Math.max(1, activeScanTarget.quantity - currentScanned);

          return (
            <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
              <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
                <div className="h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500" />

                {/* Header ของหน้าต่างสแกนรายชิ้น */}
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                  <div>
                    <p className="text-[11px] font-extrabold text-blue-600 uppercase tracking-wider">
                      สแกน QR Code ยืนยันอุปกรณ์
                    </p>
                    <h4 className="text-base font-black text-slate-900 mt-0.5">
                      {activeScanTarget.name}
                    </h4>
                    <p className="text-xs text-slate-500 font-bold">
                      รหัสที่ต้องสแกน: <span className="font-mono text-slate-900">{activeScanTarget.code || '-'}</span> • สแกนแล้ว{' '}
                      <span className="text-orange-600">{currentScanned}/{activeScanTarget.quantity} {activeScanTarget.unit || 'ชิ้น'}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsScannerPopupOpen(false);
                      setActiveScanTarget(null);
                    }}
                    className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  {/* ขั้นตอนที่ 1: ใส่จำนวนแล้วสแกนครั้งเดียว (เช่น กด 12 -> ปุ่ม × จำนวน -> สแกน) */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-slate-800">
                        1. ระบุจำนวนที่จะสแกนในครั้งนี้ (สแกนครั้งเดียวได้หลายชิ้น)
                      </label>
                      {isMultiplierLocked && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-black">
                          ล็อก ×{lockedMultiplier} ชิ้น
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={remainingQty}
                        value={qtyDraft}
                        onChange={(e) => {
                          setQtyDraft(e.target.value);
                          setIsMultiplierLocked(false);
                        }}
                        className="w-24 px-3 py-2 text-center bg-white border border-slate-300 rounded-xl text-base font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />

                      <button
                        type="button"
                        onClick={() => handleLockMultiplier()}
                        className={`px-3.5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                          isMultiplierLocked
                            ? 'bg-amber-400 text-slate-950 shadow-xs'
                            : 'bg-slate-900 hover:bg-slate-800 text-amber-300'
                        }`}
                      >
                        × จำนวน
                      </button>

                      {remainingQty > 1 && (
                        <button
                          type="button"
                          onClick={() => handleLockMultiplier(remainingQty)}
                          className="px-3 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-black transition-all cursor-pointer whitespace-nowrap"
                        >
                          ครบที่เหลือ (×{remainingQty})
                        </button>
                      )}
                    </div>
                  </div>

                  {/* ขั้นตอนที่ 2: กล้องสแกน QR Code หรือ ยิง Barcode/QR Reader */}
                  <div className="space-y-3">
                    {isCameraActive ? (
                      <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center border border-slate-800">
                        <video
                          ref={videoRef}
                          className="w-full h-full object-cover"
                          muted
                          playsInline
                        />
                        <div className="absolute inset-x-8 top-1/2 h-0.5 bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/60 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <CameraOff className="w-3.5 h-3.5" />
                          ปิดกล้อง
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={startCamera}
                        className="w-full py-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Camera className="w-6 h-6 text-blue-400" />
                        <span className="text-xs font-bold">คลิกเพื่อเปิดกล้องสแกนป้าย QR Code</span>
                      </button>
                    )}

                    {cameraError && (
                      <p className="text-[11px] text-rose-600 font-semibold text-center">{cameraError}</p>
                    )}

                    <form onSubmit={handleScanFormSubmit} className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700">
                        2. ยิงสแกนเนอร์ QR Code หรือกรอกรหัสอุปกรณ์เพื่อยืนยัน:
                      </label>
                      <div className="flex gap-2">
                        <input
                          ref={scanInputRef}
                          type="text"
                          autoFocus
                          value={scanCodeInput}
                          onChange={(e) => setScanCodeInput(e.target.value)}
                          placeholder={`สแกนรหัส ${activeScanTarget.code || ''} ที่นี่...`}
                          className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4 stroke-[3]" />
                          <span>ยืนยัน</span>
                        </button>
                      </div>
                    </form>

                    {/* ปุ่มกดจำลองยิงสแกนป้าย QR ของอุปกรณ์ชิ้นนี้ (สะดวกเวลาทดสอบบนคอมพิวเตอร์) */}
                    {activeScanTarget.code && (
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-[11px] text-slate-400 font-semibold">
                          ทดสอบสแกนป้าย QR รหัส {activeScanTarget.code}:
                        </span>
                        <button
                          type="button"
                          onClick={() => processRawScan(String(activeScanTarget.code))}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-black transition-colors cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>
                            จำลองสแกน QR ({activeScanTarget.code}) ×
                            {isMultiplierLocked ? lockedMultiplier : parseInt(qtyDraft, 10) || 1}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
