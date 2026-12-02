'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X, QrCode, Scan, Camera, CameraOff, CheckCircle2, AlertCircle,
  Clock, Package, MapPin, Plus, Minus, RotateCcw, Check, Box,
  Boxes, Save, ShieldCheck, AlertTriangle, Sparkles
} from 'lucide-react';
import { BorrowRequestRecord, BorrowRequestItemDetail } from './EquipmentReservationView';

export interface ReturnItemInspectionState {
  goodQty: number;
  consumedQty: number;
  damagedQty: number;
  lostQty: number;
  damageNote: string;
}

interface ReturnInspectionModalProps {
  isOpen: boolean;
  request: BorrowRequestRecord | null;
  onClose: () => void;
  onCompleted: (message: string) => void;
}

export default function ReturnInspectionModal({
  isOpen,
  request,
  onClose,
  onCompleted,
}: ReturnInspectionModalProps) {
  const [items, setItems] = useState<BorrowRequestItemDetail[]>([]);
  const [inspectMap, setInspectMap] = useState<Record<string, ReturnItemInspectionState>>({});
  const [expandedIssueKeys, setExpandedIssueKeys] = useState<Record<string, boolean>>({});

  // ระบบสแกน QR Code + คูณจำนวน (เหมือนหน้าจัดเตรียมอุปกรณ์)
  const [activeScanTarget, setActiveScanTarget] = useState<BorrowRequestItemDetail | null>(null);
  const [isScannerPopupOpen, setIsScannerPopupOpen] = useState(false);
  const [qtyDraft, setQtyDraft] = useState<string>('1');
  const [lockedMultiplier, setLockedMultiplier] = useState<number>(1);
  const [isMultiplierLocked, setIsMultiplierLocked] = useState<boolean>(false);
  const [scanCodeInput, setScanCodeInput] = useState('');
  const [scanFeedback, setScanFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  // กล้องสแกน QR สด
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  // หน้าต่างยืนยันอนุมัติรับคืนกลางจอ (Centered Final Confirmation Modal)
  const [isConfirmReturnOpen, setIsConfirmReturnOpen] = useState(false);
  const [finalAdminNote, setFinalAdminNote] = useState('');
  const [saving, setSaving] = useState(false);

  const getItemKey = (it: BorrowRequestItemDetail, idx?: number) => {
    if (it.code) return String(it.code).trim();
    if (it.equipment_id) return `ID_${it.equipment_id}`;
    return `IDX_${idx ?? 0}`;
  };

  useEffect(() => {
    if (!isOpen || !request) return;

    let parsedItems: BorrowRequestItemDetail[] = [];
    if (request.items_json) {
      try {
        const p = JSON.parse(request.items_json);
        if (Array.isArray(p) && p.length > 0) parsedItems = p;
      } catch {}
    }

    if (parsedItems.length === 0) {
      parsedItems = [
        {
          equipment_id: request.equipment_id,
          code: request.equipment_code,
          name: request.equipment_name,
          quantity: request.quantity || 1,
          unit: 'ชิ้น',
          item_type: 'เบิกจ่าย',
        },
      ];
    }

    setItems(parsedItems);

    const initMap: Record<string, ReturnItemInspectionState> = {};
    const initExpanded: Record<string, boolean> = {};

    parsedItems.forEach((it, idx) => {
      initMap[getItemKey(it, idx)] = {
        goodQty: 0,
        consumedQty: 0,
        damagedQty: 0,
        lostQty: 0,
        damageNote: '',
      };
    });

    if (request.returned_items_json) {
      try {
        const saved = JSON.parse(request.returned_items_json);
        if (saved && typeof saved === 'object') {
          Object.keys(saved).forEach((k) => {
            if (initMap[k] && saved[k]) {
              initMap[k] = {
                goodQty: Number(saved[k].goodQty) || 0,
                consumedQty: Number(saved[k].consumedQty) || 0,
                damagedQty: Number(saved[k].damagedQty) || 0,
                lostQty: Number(saved[k].lostQty) || 0,
                damageNote: saved[k].damageNote || '',
              };
              if (initMap[k].damagedQty > 0 || initMap[k].lostQty > 0) {
                initExpanded[k] = true;
              }
            }
          });
        }
      } catch {}
    }

    setInspectMap(initMap);
    setExpandedIssueKeys(initExpanded);
    setScanFeedback(null);
    setQtyDraft('1');
    setLockedMultiplier(1);
    setIsMultiplierLocked(false);
    setScanCodeInput('');
    setActiveScanTarget(null);
    setIsScannerPopupOpen(false);
    setIsConfirmReturnOpen(false);
    setFinalAdminNote('');
  }, [isOpen, request]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen || !isScannerPopupOpen) stopCamera();
    return () => stopCamera();
  }, [isOpen, isScannerPopupOpen]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('เบราว์เซอร์ไม่รองรับกล้อง กรุณาใช้ช่องสแกนเนอร์ด้านล่าง');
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
      setCameraError('ไม่สามารถเข้าถึงกล้องได้ กรุณาใช้เครื่องสแกนหรือกรอกรหัสด้านล่าง');
    }
  };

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
      } catch {}
    }, 450);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  });

  if (!isOpen || !request) return null;

  const getAccountedQty = (st?: ReturnItemInspectionState) => {
    if (!st) return 0;
    return st.goodQty + st.consumedQty + st.damagedQty + st.lostQty;
  };

  const extractScanPayload = (raw: string): { code: string; inlineQty?: number } => {
    let text = raw.trim();
    let inlineQty: number | undefined;

    const multMatch = text.match(/^(\d+)\s*[*xX×]\s*(.+)$/);
    if (multMatch) {
      const q = parseInt(multMatch[1], 10);
      if (q > 0) inlineQty = q;
      text = multMatch[2].trim();
    }

    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.code) {
        return { code: String(parsed.code).trim(), inlineQty };
      }
    } catch {}

    if (text.toUpperCase().startsWith('ID:')) {
      text = text.slice(3).trim();
    }

    return { code: text, inlineQty };
  };

  const handleLockMultiplier = (customQty?: number) => {
    const parsed = customQty !== undefined ? customQty : parseInt(qtyDraft, 10);
    if (isNaN(parsed) || parsed < 1) {
      setScanFeedback({ type: 'error', text: 'กรุณาระบุจำนวนอย่างน้อย 1 ชิ้น' });
      return;
    }
    setQtyDraft(String(parsed));
    setLockedMultiplier(parsed);
    setIsMultiplierLocked(true);
    setScanFeedback({
      type: 'success',
      text: `ล็อกตัวคูณ ×${parsed} ชิ้นแล้ว — สแกน QR Code อุปกรณ์ที่รับคืนได้เลย!`,
    });
    setTimeout(() => scanInputRef.current?.focus(), 50);
  };

  const processRawScan = (rawValue: string) => {
    if (!rawValue.trim()) return;
    const { code, inlineQty } = extractScanPayload(rawValue);

    const draftNum = parseInt(qtyDraft, 10);
    const qtyToAdd =
      inlineQty ??
      (isMultiplierLocked ? lockedMultiplier : !isNaN(draftNum) && draftNum > 0 ? draftNum : 1);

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
        text: `ไม่พบอุปกรณ์รหัส "${code}" ในใบยืมรายการนี้! กรุณาตรวจสอบอุปกรณ์ที่นำมาคืน`,
      });
      setScanCodeInput('');
      return;
    }

    const matchedItem = items[matchedIdx];
    if (activeScanTarget) {
      const targetKey = getItemKey(activeScanTarget);
      const matchedKey = getItemKey(matchedItem, matchedIdx);
      if (targetKey !== matchedKey) {
        setScanFeedback({
          type: 'error',
          text: `รหัส QR (${code} - ${matchedItem.name}) ไม่ตรงกับรายการที่เลือกตรวจรับ (${activeScanTarget.code || ''} ${activeScanTarget.name})!`,
        });
        setScanCodeInput('');
        return;
      }
    }

    const key = getItemKey(matchedItem, matchedIdx);
    const st = inspectMap[key] || {
      goodQty: 0,
      consumedQty: 0,
      damagedQty: 0,
      lostQty: 0,
      damageNote: '',
    };
    const borrowedQty = matchedItem.quantity;
    const accounted = getAccountedQty(st);
    const remaining = Math.max(0, borrowedQty - accounted);

    if (remaining <= 0) {
      setScanFeedback({
        type: 'warning',
        text: `"${matchedItem.name}" ตรวจรับครบตามจำนวนที่ยืมแล้ว (${borrowedQty}/${borrowedQty} ${matchedItem.unit || 'ชิ้น'})`,
      });
      setScanCodeInput('');
      return;
    }

    const addGood = Math.min(remaining, qtyToAdd);
    const nextState: ReturnItemInspectionState = {
      ...st,
      goodQty: st.goodQty + addGood,
    };

    setInspectMap((prev) => ({ ...prev, [key]: nextState }));

    const newAccounted = getAccountedQty(nextState);
    const isNowComplete = newAccounted >= borrowedQty;

    if (isNowComplete) {
      setScanFeedback({
        type: 'success',
        text: `สแกนรับคืน "${matchedItem.name}" (+${addGood} สภาพปกติ) ครบถ้วน ${newAccounted}/${borrowedQty} ${matchedItem.unit || 'ชิ้น'} แล้ว!`,
      });
    } else {
      setScanFeedback({
        type: 'warning',
        text: `สแกนรับคืน "${matchedItem.name}" (+${addGood}) แล้ว ${newAccounted}/${borrowedQty} ${matchedItem.unit || 'ชิ้น'} (ยังขาดอีก ${borrowedQty - newAccounted} ${matchedItem.unit || 'ชิ้น'})`,
      });
    }

    setScanCodeInput('');
    setQtyDraft('1');
    setLockedMultiplier(1);
    setIsMultiplierLocked(false);

    if (activeScanTarget && isNowComplete) {
      setTimeout(() => {
        setIsScannerPopupOpen(false);
        setActiveScanTarget(null);
      }, 600);
    }
  };

  // ปรับจำนวนสภาพปกติ / ใช้สิ้นเปลือง / ชำรุด / สูญหาย ของแต่ละแถวอย่างปลอดภัย ไม่ให้เกินจำนวนที่ยืม
  const updateItemInspection = (
    key: string,
    maxBorrowed: number,
    patch: Partial<ReturnItemInspectionState>
  ) => {
    setInspectMap((prev) => {
      const cur = prev[key] || {
        goodQty: 0,
        consumedQty: 0,
        damagedQty: 0,
        lostQty: 0,
        damageNote: '',
      };
      const next = { ...cur, ...patch };
      next.goodQty = Math.max(0, next.goodQty);
      next.consumedQty = Math.max(0, next.consumedQty);
      next.damagedQty = Math.max(0, next.damagedQty);
      next.lostQty = Math.max(0, next.lostQty);

      // หากปรับเพิ่มชำรุด/สูญหาย/ใช้สิ้นเปลือง จนยอดรวมเกินจำนวนที่ยืม ให้หักออกจาก goodQty อัตโนมัติ
      const nonGood = next.consumedQty + next.damagedQty + next.lostQty;
      if (nonGood > maxBorrowed) {
        // จำกัดไม่ให้เกิน maxBorrowed
        if (patch.damagedQty !== undefined) {
          next.damagedQty = Math.max(0, maxBorrowed - next.consumedQty - next.lostQty);
        } else if (patch.lostQty !== undefined) {
          next.lostQty = Math.max(0, maxBorrowed - next.consumedQty - next.damagedQty);
        } else if (patch.consumedQty !== undefined) {
          next.consumedQty = Math.max(0, maxBorrowed - next.damagedQty - next.lostQty);
        }
        next.goodQty = 0;
      } else if (next.goodQty + nonGood > maxBorrowed) {
        next.goodQty = Math.max(0, maxBorrowed - nonGood);
      }

      return { ...prev, [key]: next };
    });
  };

  const openRowScanner = (item: BorrowRequestItemDetail) => {
    setActiveScanTarget(item);
    setQtyDraft('1');
    setLockedMultiplier(1);
    setIsMultiplierLocked(false);
    setScanCodeInput('');
    setScanFeedback(null);
    setIsScannerPopupOpen(true);
    setTimeout(() => scanInputRef.current?.focus(), 80);
  };

  // สรุปยอดรวมทั้งหมด
  const totalBorrowedUnits = items.reduce((sum, it) => sum + it.quantity, 0);
  const totalGoodUnits = items.reduce(
    (sum, it, idx) => sum + (inspectMap[getItemKey(it, idx)]?.goodQty || 0),
    0
  );
  const totalConsumedUnits = items.reduce(
    (sum, it, idx) => sum + (inspectMap[getItemKey(it, idx)]?.consumedQty || 0),
    0
  );
  const totalDamagedUnits = items.reduce(
    (sum, it, idx) => sum + (inspectMap[getItemKey(it, idx)]?.damagedQty || 0),
    0
  );
  const totalLostUnits = items.reduce(
    (sum, it, idx) => sum + (inspectMap[getItemKey(it, idx)]?.lostQty || 0),
    0
  );
  const totalAccountedUnits =
    totalGoodUnits + totalConsumedUnits + totalDamagedUnits + totalLostUnits;

  const completedRowsCount = items.filter(
    (it, idx) => getAccountedQty(inspectMap[getItemKey(it, idx)]) >= it.quantity
  ).length;
  const isAllComplete = items.length > 0 && completedRowsCount === items.length;
  const hasAnyChecked = totalAccountedUnits > 0;

  // บันทึกค้างไว้ชั่วคราว
  const handleSavePartial = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_RETURN_PROGRESS',
          request_id: request.id,
          returned_items: inspectMap,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
      onCompleted(`บันทึกความคืบหน้าการตรวจรับคืน (${totalAccountedUnits}/${totalBorrowedUnits} ชิ้น) แล้ว`);
      onClose();
    } catch (err: any) {
      setScanFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  // ยืนยันอนุมัติการรับคืนขั้นสุดท้าย (จากหน้าต่างยืนยันกลางจอ)
  const handleFinalConfirmReturn = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/borrow', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'COMPLETE_RETURN',
          request_id: request.id,
          returned_items: inspectMap,
          admin_note:
            finalAdminNote.trim() ||
            `อนุมัติรับคืนสำเร็จ (สภาพปกติ ${totalGoodUnits} ชิ้น${
              totalConsumedUnits > 0 ? `, ใช้สิ้นเปลือง ${totalConsumedUnits} ชิ้น` : ''
            }${totalDamagedUnits > 0 ? `, ชำรุด ${totalDamagedUnits} ชิ้น` : ''}${
              totalLostUnits > 0 ? `, สูญหาย ${totalLostUnits} ชิ้น` : ''
            })`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถอนุมัติการรับคืนได้');

      onCompleted(
        `อนุมัติรับคืนคำขอ "${request.title || request.request_no}" สำเร็จ! (คืนเข้าสต็อกพร้อมใช้ +${totalGoodUnits} ชิ้น)`
      );
      setIsConfirmReturnOpen(false);
      onClose();
    } catch (err: any) {
      setScanFeedback({ type: 'error', text: err.message });
      setIsConfirmReturnOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/65 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div className="relative bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden my-auto">
        {/* Top Status Bar 3 สี */}
        <div
          className={`h-2.5 shrink-0 transition-colors duration-300 ${
            isAllComplete ? 'bg-emerald-500' : hasAnyChecked ? 'bg-orange-500' : 'bg-red-500'
          }`}
        />

        {/* 1. Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start sm:items-center justify-between gap-4 bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border shadow-xs ${
                isAllComplete
                  ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                  : hasAnyChecked
                  ? 'bg-orange-100 text-orange-700 border-orange-300'
                  : 'bg-indigo-600 text-white border-indigo-700'
              }`}
            >
              <RotateCcw className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-base sm:text-xl font-black text-slate-900">
                  ตรวจรับคืนอุปกรณ์ & สแกน QR Code ตรวจสภาพ
                </h3>
                <span className="px-2.5 py-0.5 rounded-lg bg-slate-200/80 text-slate-700 font-mono text-xs font-extrabold">
                  {request.request_no}
                </span>
              </div>
              <p className="text-xs text-slate-600 font-semibold mt-0.5">
                รายการ: <span className="text-slate-900 font-extrabold">{request.title || request.equipment_name}</span> • ผู้คืน:{' '}
                <span className="text-indigo-700 font-bold">{request.user_name} ({request.user_student_id})</span> • กำหนดคืน:{' '}
                <span className="font-bold text-slate-800">{request.return_date}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-full cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. Legend 3 สี + POS Multiplier Scan Bar */}
        <div className="px-6 py-4 bg-white border-b border-slate-200 space-y-3.5 shrink-0">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                สีแดง = ยังไม่สแกนรับคืน
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                สีส้ม = รับคืนยังไม่ครบ
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                สีเขียว = ตรวจครบตามจำนวน
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-extrabold text-slate-700">
                ตรวจรับแล้ว{' '}
                <span className={isAllComplete ? 'text-emerald-600' : 'text-indigo-600'}>
                  {completedRowsCount}/{items.length} รายการ
                </span>{' '}
                ({totalAccountedUnits}/{totalBorrowedUnits} ชิ้น)
              </span>
              <div className="w-28 h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                <div
                  className={`h-full transition-all duration-300 ${
                    isAllComplete ? 'bg-emerald-500' : hasAnyChecked ? 'bg-orange-500' : 'bg-red-500'
                  }`}
                  style={{
                    width: `${totalBorrowedUnits > 0 ? Math.round((totalAccountedUnits / totalBorrowedUnits) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* แถบใส่จำนวน × สแกนรับคืนครั้งเดียว */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              processRawScan(scanCodeInput);
            }}
            className="p-3.5 rounded-2xl bg-slate-900 text-white flex flex-col lg:flex-row items-stretch lg:items-center gap-3 shadow-inner"
          >
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 gap-1.5">
                <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">จำนวนรับคืน:</span>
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
              >
                <span>× จำนวน</span>
                {isMultiplierLocked && <span>({lockedMultiplier})</span>}
              </button>
            </div>

            <div className="relative flex-1 flex items-center gap-2">
              <div className="relative flex-1">
                <Scan className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={scanCodeInput}
                  onChange={(e) => setScanCodeInput(e.target.value)}
                  placeholder="ยิงเครื่องสแกน QR Code อุปกรณ์ที่นำมาคืน หรือพิมพ์รหัส เช่น 001 (หรือ 5*001)..."
                  className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs sm:text-sm font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-all cursor-pointer shrink-0 flex items-center gap-1.5 shadow-sm"
              >
                <QrCode className="w-4 h-4" />
                <span>สแกนรับคืน</span>
              </button>
            </div>
          </form>

          {scanFeedback && (
            <div
              className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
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

        {/* 3. รายการอุปกรณ์ที่ต้องตรวจรับคืน (3 สี แดง / ส้ม / เขียว + ตรวจสภาพ) */}
        <div className="p-6 overflow-y-auto flex-1 space-y-3.5 bg-slate-50/50">
          {items.map((item, idx) => {
            const key = getItemKey(item, idx);
            const st = inspectMap[key] || {
              goodQty: 0,
              consumedQty: 0,
              damagedQty: 0,
              lostQty: 0,
              damageNote: '',
            };
            const borrowedQty = item.quantity;
            const unit = item.unit || 'ชิ้น';
            const accounted = getAccountedQty(st);
            const remaining = Math.max(0, borrowedQty - accounted);
            const isConsumableType = item.item_type !== 'ครุภัณฑ์';
            const hasIssue = st.damagedQty > 0 || st.lostQty > 0;
            const isIssueOpen = Boolean(expandedIssueKeys[key]);

            const stateColor: 'RED' | 'ORANGE' | 'GREEN' =
              accounted === 0 ? 'RED' : accounted < borrowedQty ? 'ORANGE' : 'GREEN';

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
                ? 'ตรวจสอบครบถ้วน'
                : stateColor === 'ORANGE'
                ? `ยังไม่ครบ (ขาด ${remaining} ${unit})`
                : 'ยังไม่ตรวจรับคืน';

            return (
              <div key={key} className={`rounded-2xl p-4 transition-all duration-200 space-y-3 ${cardClasses}`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  {/* ข้อมูลอุปกรณ์ฝั่งซ้าย */}
                  <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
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

                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-slate-900 text-sm sm:text-base">{item.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-white/90 border border-slate-300 text-slate-800 font-mono text-xs font-extrabold">
                          รหัส: {item.code || '-'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/80 text-slate-700 border border-slate-200">
                          {item.item_type === 'ครุภัณฑ์' ? (
                            <Box className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <Boxes className="w-3 h-3 text-blue-600" />
                          )}
                          {item.item_type || 'เบิกจ่าย'}
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black ${statusBadgeClasses}`}>
                          <span>{statusLabel}</span>
                        </span>
                      </div>

                      {/* สรุปสภาพย่อยของรายการนี้ */}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        {st.goodQty > 0 && (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                            คืนสภาพปกติ: {st.goodQty} {unit}
                          </span>
                        )}
                        {st.consumedQty > 0 && (
                          <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-300">
                            ใช้สิ้นเปลืองแล้ว: {st.consumedQty} {unit}
                          </span>
                        )}
                        {st.damagedQty > 0 && (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300">
                            ชำรุด: {st.damagedQty} {unit}
                          </span>
                        )}
                        {st.lostQty > 0 && (
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-white">
                            สูญหาย: {st.lostQty} {unit}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* ปุ่มควบคุมและสแกนด้านหลังอุปกรณ์ */}
                  <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                    {/* ตัวนับสภาพปกติ + ปรับลด/เพิ่มได้ */}
                    <div className="flex items-center gap-1 bg-white px-2.5 py-1.5 rounded-xl border border-slate-300 shadow-2xs">
                      {st.goodQty > 0 && (
                        <button
                          type="button"
                          onClick={() => updateItemInspection(key, borrowedQty, { goodQty: st.goodQty - 1 })}
                          className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span
                        className={`px-2 text-xs sm:text-sm font-black ${
                          stateColor === 'GREEN'
                            ? 'text-emerald-700'
                            : stateColor === 'ORANGE'
                            ? 'text-orange-600'
                            : 'text-red-600'
                        }`}
                      >
                        {accounted} / {borrowedQty} {unit}
                      </span>
                      {accounted > 0 && remaining > 0 && (
                        <button
                          type="button"
                          onClick={() => updateItemInspection(key, borrowedQty, { goodQty: st.goodQty + 1 })}
                          className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* ปุ่มลัด "ใช้สิ้นเปลืองแล้ว" เฉพาะประเภทเบิกจ่าย */}
                    {isConsumableType && remaining > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateItemInspection(key, borrowedQty, {
                            consumedQty: st.consumedQty + remaining,
                          })
                        }
                        className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-black transition-all cursor-pointer"
                        title="ระบุว่าวัสดุเบิกจ่ายที่เหลือถูกนำไปใช้ในชิ้นงานแล้ว (ไม่ต้องคืนเข้าสต็อก)"
                      >
                        ใช้หมดแล้ว (+{remaining})
                      </button>
                    )}

                    {/* ปุ่มบันทึกชำรุด / สูญหาย */}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIssueKeys((prev) => ({ ...prev, [key]: !prev[key] }))
                      }
                      className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                        hasIssue || isIssueOpen
                          ? 'bg-rose-600 text-white border-rose-700'
                          : 'bg-white hover:bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>ชำรุด/หาย</span>
                    </button>

                    {/* ปุ่มสแกน QR รับคืน */}
                    {stateColor !== 'GREEN' ? (
                      <button
                        type="button"
                        onClick={() => openRowScanner(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black shadow-sm transition-all cursor-pointer"
                      >
                        <QrCode className="w-4 h-4" />
                        <span>{stateColor === 'ORANGE' ? 'สแกนเพิ่ม' : 'สแกน QR'}</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black">
                          <Check className="w-4 h-4 stroke-[3]" />
                          <span>ครบแล้ว</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setInspectMap((prev) => ({
                              ...prev,
                              [key]: {
                                goodQty: 0,
                                consumedQty: 0,
                                damagedQty: 0,
                                lostQty: 0,
                                damageNote: '',
                              },
                            }))
                          }
                          title="ล้างค่าเพื่อตรวจใหม่"
                          className="p-2 rounded-xl bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-emerald-300 cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* แผงย่อยสำหรับระบุจำนวนชำรุด / สูญหาย / ใช้สิ้นเปลือง และอาการเสีย */}
                {isIssueOpen && (
                  <div className="p-3.5 rounded-xl bg-white/95 border border-rose-200 space-y-3 text-xs animate-in fade-in duration-150">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-emerald-700 mb-1">
                          คืนสภาพปกติ ({unit})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={borrowedQty}
                          value={st.goodQty}
                          onChange={(e) =>
                            updateItemInspection(key, borrowedQty, {
                              goodQty: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-black text-slate-900"
                        />
                      </div>

                      {isConsumableType && (
                        <div>
                          <label className="block text-[11px] font-bold text-blue-700 mb-1">
                            ใช้สิ้นเปลืองแล้ว ({unit})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={borrowedQty}
                            value={st.consumedQty}
                            onChange={(e) =>
                              updateItemInspection(key, borrowedQty, {
                                consumedQty: parseInt(e.target.value, 10) || 0,
                              })
                            }
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-black text-blue-800"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-bold text-rose-700 mb-1">
                          ชำรุด/เสียหาย ({unit})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={borrowedQty}
                          value={st.damagedQty}
                          onChange={(e) =>
                            updateItemInspection(key, borrowedQty, {
                              damagedQty: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="w-full px-2.5 py-1.5 bg-rose-50 border border-rose-300 rounded-lg font-black text-rose-800"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          สูญหาย ({unit})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={borrowedQty}
                          value={st.lostQty}
                          onChange={(e) =>
                            updateItemInspection(key, borrowedQty, {
                              lostQty: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="w-full px-2.5 py-1.5 bg-slate-100 border border-slate-300 rounded-lg font-black text-slate-900"
                        />
                      </div>
                    </div>

                    {(st.damagedQty > 0 || st.lostQty > 0) && (
                      <div>
                        <label className="block text-[11px] font-bold text-rose-700 mb-1">
                          ระบุอาการชำรุด / สาเหตุความเสียหาย (จะถูกส่งไปยังรายงานอุปกรณ์ชำรุดอัตโนมัติ):
                        </label>
                        <input
                          type="text"
                          value={st.damageNote}
                          onChange={(e) =>
                            updateItemInspection(key, borrowedQty, { damageNote: e.target.value })
                          }
                          placeholder="เช่น ขาพินหัก 1 ตัว, หน้าจอไม่ติด..."
                          className="w-full px-3 py-2 bg-white border border-rose-300 rounded-xl text-xs text-slate-900"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 4. Footer */}
        <div className="px-6 py-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="text-xs font-bold">
            {isAllComplete ? (
              <span className="text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ตรวจสอบครบถ้วนทุกรายการแล้ว พร้อมกดอนุมัติรับคืนอุปกรณ์!
              </span>
            ) : (
              <span className="text-slate-500">
                กรุณาสแกนรับคืนหรือระบุสภาพให้ครบทุกชิ้นจนเป็นสีเขียวทั้งหมดก่อนอนุมัติรับคืน
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>

            {!isAllComplete && hasAnyChecked && (
              <button
                type="button"
                onClick={handleSavePartial}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-100 hover:bg-orange-200 text-orange-800 border border-orange-300 text-xs font-black cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>บันทึกค้างไว้ ({totalAccountedUnits}/{totalBorrowedUnits})</span>
              </button>
            )}

            <button
              type="button"
              disabled={saving || !isAllComplete}
              onClick={() => setIsConfirmReturnOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-xs sm:text-sm font-black shadow-md shadow-emerald-500/20 disabled:shadow-none transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isAllComplete
                  ? 'ยืนยันอนุมัติการรับคืน'
                  : `ยังตรวจไม่ครบ (${completedRowsCount}/${items.length} รายการ)`}
              </span>
            </button>
          </div>
        </div>

        {/* 5. หน้าต่างสแกน QR รายชิ้น */}
        {isScannerPopupOpen && activeScanTarget && (() => {
          const targetKey = getItemKey(activeScanTarget);
          const curSt = inspectMap[targetKey];
          const accounted = getAccountedQty(curSt);
          const remainingQty = Math.max(1, activeScanTarget.quantity - accounted);

          return (
            <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
              <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
                <div className="h-2 bg-gradient-to-r from-orange-500 to-emerald-500" />
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                  <div>
                    <p className="text-[11px] font-extrabold text-emerald-600 uppercase">
                      สแกน QR Code รับคืนอุปกรณ์
                    </p>
                    <h4 className="text-base font-black text-slate-900 mt-0.5">
                      {activeScanTarget.name}
                    </h4>
                    <p className="text-xs text-slate-500 font-bold">
                      รหัส: <span className="font-mono text-slate-900">{activeScanTarget.code || '-'}</span> • ตรวจแล้ว{' '}
                      <span className="text-orange-600">
                        {accounted}/{activeScanTarget.quantity} {activeScanTarget.unit || 'ชิ้น'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsScannerPopupOpen(false);
                      setActiveScanTarget(null);
                    }}
                    className="p-2 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <label className="text-xs font-black text-slate-800 block">
                      1. ระบุจำนวนที่รับคืนสภาพปกติในรอบสแกนนี้:
                    </label>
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
                        className="w-24 px-3 py-2 text-center bg-white border border-slate-300 rounded-xl text-base font-black text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => handleLockMultiplier()}
                        className={`px-3.5 py-2.5 rounded-xl text-xs font-black cursor-pointer ${
                          isMultiplierLocked
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-900 text-amber-300'
                        }`}
                      >
                        × จำนวน
                      </button>
                      {remainingQty > 1 && (
                        <button
                          type="button"
                          onClick={() => handleLockMultiplier(remainingQty)}
                          className="px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-black cursor-pointer whitespace-nowrap"
                        >
                          ครบที่เหลือ (×{remainingQty})
                        </button>
                      )}
                    </div>
                  </div>

                  {isCameraActive ? (
                    <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center">
                      <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                      <div className="absolute inset-x-8 top-1/2 h-0.5 bg-emerald-400 animate-pulse" />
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
                      className="w-full py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white flex flex-col items-center justify-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-6 h-6 text-emerald-400" />
                      <span className="text-xs font-bold">เปิดกล้องสแกนป้าย QR Code</span>
                    </button>
                  )}

                  {cameraError && (
                    <p className="text-[11px] text-rose-600 font-semibold text-center">{cameraError}</p>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      processRawScan(scanCodeInput);
                    }}
                    className="space-y-2"
                  >
                    <label className="block text-xs font-bold text-slate-700">
                      2. ยิงสแกนเนอร์ QR Code หรือกรอกรหัสอุปกรณ์:
                    </label>
                    <div className="flex gap-2">
                      <input
                        ref={scanInputRef}
                        type="text"
                        autoFocus
                        value={scanCodeInput}
                        onChange={(e) => setScanCodeInput(e.target.value)}
                        placeholder={`สแกนรหัส ${activeScanTarget.code || ''}...`}
                        className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                      >
                        ยืนยัน
                      </button>
                    </div>
                  </form>

                  {activeScanTarget.code && (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 font-semibold">
                        ทดสอบสแกน QR รหัส {activeScanTarget.code}:
                      </span>
                      <button
                        type="button"
                        onClick={() => processRawScan(String(activeScanTarget.code))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-black cursor-pointer"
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
          );
        })()}

        {/* 6. หน้าต่างยืนยันอนุมัติการรับคืนกลางจอ (Centered Final Confirmation Modal) */}
        {isConfirmReturnOpen && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-auto">
              <div className="h-2 bg-gradient-to-r from-emerald-500 to-teal-500" />
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <div>
                      <h4 className="text-lg font-black text-slate-900">
                        ยืนยันอนุมัติการรับคืนอุปกรณ์
                      </h4>
                      <p className="text-xs text-slate-500">
                        ตรวจสอบสรุปผลการตรวจรับคืนก่อนอัปเดตคลังสต็อกอุปกรณ์
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsConfirmReturnOpen(false)}
                    className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* สรุปยอดการคืนแยกตามสภาพ */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-bold">รายการคำขอ:</span>
                    <span className="font-extrabold text-slate-900">
                      {request.title || request.request_no} ({request.user_name})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-emerald-700 font-bold">คืนสภาพปกติ (บวกกลับเข้าคลัง):</span>
                    <span className="font-black text-emerald-700">+{totalGoodUnits} ชิ้น</span>
                  </div>
                  {totalConsumedUnits > 0 && (
                    <div className="flex justify-between">
                      <span className="text-blue-700 font-bold">วัสดุใช้สิ้นเปลืองแล้ว:</span>
                      <span className="font-black text-blue-700">{totalConsumedUnits} ชิ้น</span>
                    </div>
                  )}
                  {totalDamagedUnits > 0 && (
                    <div className="flex justify-between">
                      <span className="text-rose-700 font-bold">ชำรุด/เสียหาย (ส่งรายงานชำรุด):</span>
                      <span className="font-black text-rose-700">{totalDamagedUnits} ชิ้น</span>
                    </div>
                  )}
                  {totalLostUnits > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-800 font-bold">สูญหาย (ส่งรายงานสูญหาย):</span>
                      <span className="font-black text-slate-900">{totalLostUnits} ชิ้น</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    บันทึกผลการตรวจรับคืน (ไม่บังคับ):
                  </label>
                  <textarea
                    rows={2}
                    value={finalAdminNote}
                    onChange={(e) => setFinalAdminNote(e.target.value)}
                    placeholder="เช่น รับคืนอุปกรณ์ครบถ้วน สภาพสมบูรณ์เรียบร้อย..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white resize-none"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsConfirmReturnOpen(false)}
                    disabled={saving}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    ย้อนกลับ
                  </button>
                  <button
                    type="button"
                    onClick={handleFinalConfirmReturn}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md shadow-emerald-500/25 cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>{saving ? 'กำลังบันทึก...' : 'ยืนยันรับคืนเสร็จสิ้น'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
