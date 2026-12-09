'use client';

import React from 'react';
import {
  AlertTriangle, Wrench, Search, CheckCircle2, Check,
  AlertOctagon, HelpCircle, Flame, CalendarClock, RefreshCw, CornerDownLeft
} from 'lucide-react';

export interface DamageReportRecord {
  id: number;
  request_id?: number | null;
  request_no?: string | null;
  user_id?: number | null;
  user_name?: string | null;
  user_student_id?: string | null;
  user_phone?: string | null;
  equipment_id?: number | null;
  equipment_code?: string | null;
  equipment_name: string;
  equipment_image_url?: string | null;
  equipment_status?: string | null;
  equipment_available?: number | null;
  equipment_total_quantity?: number | null;
  equipment_unit?: string | null;
  equipment_location?: string | null;
  issue_type: 'DAMAGED' | 'LOST' | 'MALFUNCTION';
  quantity: number;
  severity?: 'LOW' | 'MEDIUM' | 'HIGH';
  description?: string | null;
  image_url?: string | null;
  status: 'OPEN' | 'INVESTIGATING' | 'REPAIRING' | 'RESOLVED';
  admin_note?: string | null;
  resolution_type?: string | null;
  request_action?: 'RETURN_ONLY' | 'REPLACE_NEW' | string | null;
  appointment_date?: string | null;
  proposed_appointment_date?: string | null;
  schedule_status?: 'NONE' | 'PENDING_ADMIN' | 'ADMIN_PROPOSED' | 'USER_PROPOSED' | 'CONFIRMED' | string | null;
  schedule_note?: string | null;
  replacement_delivered?: number | null;
  borrow_deducted?: number | null;
  damaged_confirmed_qty?: number | null;
  normal_confirmed_qty?: number | null;
  received_qty?: number | null;
  created_at: string;
  updated_at?: string;
}

export function renderDamageStatusBadge(status: string) {
  switch (status) {
    case 'OPEN':
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-700 border border-amber-200">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          รอตรวจสอบ
        </span>
      );
    case 'INVESTIGATING':
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-blue-700 border border-blue-200">
          <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
          กำลังตรวจสอบ
        </span>
      );
    case 'REPAIRING':
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-purple-50 text-purple-700 border border-purple-200">
          <span className="w-2 h-2 rounded-full bg-purple-600 animate-pulse" />
          อยู่ระหว่างซ่อม/แก้ไข
        </span>
      );
    case 'RESOLVED':
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          ปิดงานแล้ว
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
          {status}
        </span>
      );
  }
}

export function renderIssueTypeBadge(issueType: string) {
  switch (issueType) {
    case 'LOST':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-black bg-slate-800 text-white">
          <HelpCircle className="w-3 h-3" />
          สูญหาย
        </span>
      );
    case 'MALFUNCTION':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-black bg-orange-50 text-orange-700 border border-orange-200">
          <AlertTriangle className="w-3 h-3" />
          ทำงานผิดปกติ
        </span>
      );
    case 'DAMAGED':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-black bg-rose-50 text-rose-700 border border-rose-200">
          <AlertOctagon className="w-3 h-3" />
          ชำรุดเสียหาย
        </span>
      );
  }
}

export function renderSeverityBadge(severity?: string) {
  switch (severity) {
    case 'HIGH':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-red-100 text-red-700 border border-red-200">
          <Flame className="w-3 h-3" />
          เร่งด่วน
        </span>
      );
    case 'LOW':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
          เล็กน้อย
        </span>
      );
    case 'MEDIUM':
    default:
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
          ปานกลาง
        </span>
      );
  }
}

export function getResolutionLabel(
  resolutionType?: string | null,
  damagedQty?: number | null,
  normalQty?: number | null
) {
  if (
    resolutionType === 'PARTIAL_DAMAGED' ||
    ((damagedQty ?? 0) > 0 && (normalQty ?? 0) > 0)
  ) {
    return `ชำรุดจริง ${damagedQty ?? 0} ชิ้น / ใช้งานได้ปกติ ${normalQty ?? 0} ชิ้น`;
  }
  switch (resolutionType) {
    case 'DAMAGED_CONFIRMED':
      return 'ชำรุดจริง';
    case 'FIXED_RESTORED':
      return 'ใช้งานได้ปกติ';
    case 'REPLACED':
      return 'ชำรุดจริง (ส่งมอบอุปกรณ์ทดแทนแล้ว)';
    case 'UNREPAIRABLE':
      return 'ไม่สามารถซ่อมแซมได้ (ระงับการใช้งาน)';
    case 'DISPOSED':
      return 'ตัดจำหน่ายออกจากคลังแล้ว';
    default:
      return 'ดำเนินการแก้ไขเสร็จสิ้น';
  }
}

export function renderRequestActionBadge(action?: string | null, delivered?: number | null) {
  if (action === 'REPLACE_NEW') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200">
        <RefreshCw className="w-3 h-3" />
        {delivered ? 'รับชิ้นใหม่ทดแทนแล้ว' : 'ขอรับชิ้นใหม่ทดแทน'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
      <CornerDownLeft className="w-3 h-3" />
      คืนอุปกรณ์อย่างเดียว
    </span>
  );
}

export function renderScheduleStatusBadge(
  scheduleStatus?: string | null,
  appointmentDate?: string | null,
  requestAction?: string | null
) {
  if (!scheduleStatus || scheduleStatus === 'NONE') return null;
  const prefix = requestAction === 'REPLACE_NEW' ? 'รับของใหม่' : 'นัดคืน';
  switch (scheduleStatus) {
    case 'CONFIRMED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CalendarClock className="w-3 h-3" />
          ยืนยัน{prefix}{appointmentDate ? `: ${appointmentDate}` : ''}
        </span>
      );
    case 'ADMIN_PROPOSED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-200 animate-pulse">
          <CalendarClock className="w-3 h-3" />
          เจ้าหน้าที่เสนอเวลา{prefix}ใหม่
        </span>
      );
    case 'USER_PROPOSED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-black bg-blue-50 text-blue-700 border border-blue-200">
          <CalendarClock className="w-3 h-3" />
          ผู้ใช้งานขอเปลี่ยนเวลา{prefix}
        </span>
      );
    case 'PENDING_ADMIN':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
          <CalendarClock className="w-3 h-3" />
          รอยืนยัน{prefix}{appointmentDate ? `: ${appointmentDate}` : ''}
        </span>
      );
  }
}

/**
 * แถบแสดงขั้นตอนการจัดการแจ้งชำรุด 3 ขั้นตอน (ใช้ร่วมกันทั้งฝั่งผู้ใช้งานและเจ้าหน้าที่)
 */
export function DamageProgressStepper({ status }: { status: string }) {
  const stepIndex =
    status === 'RESOLVED'
      ? 3
      : status === 'INVESTIGATING' || status === 'REPAIRING'
      ? 2
      : 1;

  const steps = [
    { id: 1, label: 'รอนัดหมาย / แจ้งเรื่อง', icon: AlertTriangle },
    { id: 2, label: 'กำลังตรวจสอบอุปกรณ์', icon: Search },
    { id: 3, label: 'สรุปผล & ปิดงาน', icon: CheckCircle2 },
  ];

  return (
    <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100/70 border border-slate-200/80">
      <div className="flex items-center justify-between mb-3.5">
        <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
          สถานะการดำเนินการ
        </span>
        <span
          className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border ${
            stepIndex === 3
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : stepIndex === 2
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : 'bg-amber-50 text-amber-700 border-amber-200'
          }`}
        >
          {stepIndex === 1 && 'รอนัดหมาย / ตรวจสอบ'}
          {stepIndex === 2 && 'อยู่ระหว่างตรวจสอบอุปกรณ์'}
          {stepIndex === 3 && 'ดำเนินการเสร็จสิ้น'}
        </span>
      </div>

      <div className="relative grid grid-cols-3 gap-2">
        <div className="absolute top-4 left-[16%] right-[16%] h-0.5 bg-slate-200 -z-0" />
        <div
          className="absolute top-4 left-[16%] h-0.5 bg-emerald-500 transition-all duration-300 -z-0"
          style={{ width: stepIndex === 1 ? '0%' : stepIndex === 2 ? '34%' : '68%' }}
        />
        {steps.map((step) => {
          const isDone = stepIndex === 3 || step.id < stepIndex;
          const isActive = step.id === stepIndex && stepIndex < 3;
          const Icon = step.icon;

          return (
            <div key={step.id} className="relative z-10 flex flex-col items-center text-center gap-1.5">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${
                  isDone
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : isActive
                    ? 'bg-white border-blue-600 text-blue-600 shadow-sm ring-4 ring-blue-100'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                {isDone ? <Check className="w-4 h-4 stroke-[3]" /> : <Icon className="w-3.5 h-3.5" />}
              </div>
              <span
                className={`text-[11px] font-bold leading-tight ${
                  isDone
                    ? 'text-emerald-700'
                    : isActive
                    ? 'text-blue-700 font-black'
                    : 'text-slate-400'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
