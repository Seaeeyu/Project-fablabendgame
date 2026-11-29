'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LogOut, Wrench, Calendar, Clock, CheckCircle, Package, 
  ChevronDown, UserCircle2, Search, AlertTriangle, Layers,
  CalendarDays, FileText, CheckSquare, PackageCheck, QrCode, AlertOctagon, Sliders, LayoutDashboard,
  RotateCcw, Scan, ArrowRight, Info, CheckCircle2
} from 'lucide-react';
import PolicySettingsView from '@/components/PolicySettingsView';
import EquipmentManagementView from '@/components/EquipmentManagementView';

export default function UserDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [permissions, setPermissions] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<
    'reserve' | 'return' | 'history' | 'report' | 'catalog' |
    'approvals' | 'handover' | 'equipment' | 'damaged' | 'policy' | 'dashboard'
  >('reserve');

  const [returnSuccess, setReturnSuccess] = useState<string | null>(null);

  const loadPermissions = () => {
    fetch(`/api/settings/permissions?t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.permissions) setPermissions(data.permissions);
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => {
        if (!res.ok) throw new Error('Unauthorized');
        return res.json();
      })
      .then((data) => {
        setUser(data.user);
        setLoading(false);
      })
      .catch(() => {
        router.push('/login');
      });

    loadPermissions();

    window.addEventListener('focus', loadPermissions);
    window.addEventListener('permissionsUpdated', loadPermissions);
    return () => {
      window.removeEventListener('focus', loadPermissions);
      window.removeEventListener('permissionsUpdated', loadPermissions);
    };
  }, [router]);

  const canAccess = (menuKey: string) => {
    if (!permissions) return true;
    if (!permissions[menuKey]) return false;
    return permissions[menuKey].roles?.includes(user?.role || 'USER');
  };

  useEffect(() => {
    if (!permissions) return;
    const tabMap: Record<string, string> = {
      reserve: 'user_reserve',
      return: 'user_return',
      history: 'user_history',
      report: 'user_report',
      catalog: 'user_catalog',
      approvals: 'admin_approvals',
      handover: 'admin_handover',
      equipment: 'admin_equipment',
      damaged: 'admin_damaged',
      policy: 'super_policy',
      dashboard: 'super_dashboard',
    };
    if (!canAccess(tabMap[activeTab])) {
      const allTabs = ['reserve', 'return', 'history', 'report', 'catalog', 'approvals', 'handover', 'equipment', 'damaged', 'policy', 'dashboard'] as const;
      const available = allTabs.find((t) => canAccess(tabMap[t]));
      if (available) setActiveTab(available);
    }
  }, [permissions]);

  const handleLogout = async () => {
    await fetch('/api/auth/me', { method: 'POST' });
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-slate-600 font-medium text-sm">
        กำลังโหลดข้อมูลผู้ใช้งาน...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f3f4f8] text-slate-800 flex">
      {/* 1. SIDEBAR */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 min-h-screen sticky top-0 h-screen z-30">
        {/* Logo & System Name */}
        <div className="p-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <Wrench className="w-5 h-5" />
          </div>
          <div className="overflow-hidden">
            <h1 className="text-sm font-extrabold text-slate-900 leading-tight tracking-tight truncate">
              FABLAB RMUTT
            </h1>
            <p className="text-[11px] text-slate-400 font-medium truncate">
              ระบบยืม-คืนอุปกรณ์ FabLab
            </p>
          </div>
        </div>

        {/* Sidebar Navigation */}
        <nav className="p-4 space-y-1.5 flex-1 overflow-y-auto">
          {/* เมนูที่ 1: จองยืมอุปกรณ์ล่วงหน้า */}
          {canAccess('user_reserve') && (
            <button
              type="button"
              onClick={() => setActiveTab('reserve')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                activeTab === 'reserve'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Calendar className="w-4 h-4 text-slate-800" />
              <span>จองยืมอุปกรณ์</span>
            </button>
          )}

          {/* เมนูที่ 2: การคืนอุปกรณ์ (เพิ่มใหม่) */}
          {canAccess('user_return') && (
            <>
              {canAccess('user_reserve') && <div className="border-t border-slate-100 my-2" />}
              <button
                type="button"
                onClick={() => setActiveTab('return')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                  activeTab === 'return'
                    ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <RotateCcw className="w-4 h-4 text-slate-800" />
                <span>การคืนอุปกรณ์</span>
              </button>
            </>
          )}

          {/* เมนูที่ 3: ประวัติการยืม-คืน */}
          {canAccess('user_history') && (
            <>
              {(canAccess('user_reserve') || canAccess('user_return')) && <div className="border-t border-slate-100 my-2" />}
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Clock className="w-4 h-4 text-slate-800" />
                <span>ประวัติการยืม-คืน</span>
              </button>
            </>
          )}

          {/* เมนูที่ 4: แจ้งชำรุด/มีปัญหา */}
          {canAccess('user_report') && (
            <>
              {(canAccess('user_reserve') || canAccess('user_return') || canAccess('user_history')) && <div className="border-t border-slate-100 my-2" />}
              <button
                type="button"
                onClick={() => setActiveTab('report')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                  activeTab === 'report'
                    ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <AlertTriangle className="w-4 h-4 text-slate-800" />
                <span>แจ้งอุปกรณ์ชำรุด</span>
              </button>
            </>
          )}

          {/* กรณีได้รับสิทธิ์ รายการอุปกรณ์ เพิ่มเติม */}
          {canAccess('user_catalog') && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                  activeTab === 'catalog'
                    ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Search className="w-4 h-4 text-slate-800" />
                <span>รายการอุปกรณ์</span>
              </button>
            </div>
          )}

          {/* เมนูเพิ่มเติมที่ได้รับสิทธิ์ (เจ้าหน้าที่ / นโยบายระบบ) */}
          {(canAccess('admin_approvals') || canAccess('admin_handover') || canAccess('admin_equipment') || canAccess('admin_damaged') || canAccess('super_policy')) && (
            <div className="pt-3 pb-1 border-t border-slate-100 my-1.5">
              <p className="px-3 py-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                เมนูที่ได้รับสิทธิ์เพิ่มเติม
              </p>
            </div>
          )}

          {canAccess('admin_approvals') && (
            <button
              type="button"
              onClick={() => setActiveTab('approvals')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                activeTab === 'approvals'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <CheckSquare className="w-4 h-4 text-slate-800" />
              <span>อนุมัติคำขอยืม</span>
            </button>
          )}

          {canAccess('admin_handover') && (
            <button
              type="button"
              onClick={() => setActiveTab('handover')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                activeTab === 'handover'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <PackageCheck className="w-4 h-4 text-slate-800" />
              <span>ส่งมอบ - รับคืน</span>
            </button>
          )}

          {canAccess('admin_equipment') && (
            <button
              type="button"
              onClick={() => setActiveTab('equipment')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                activeTab === 'equipment'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <QrCode className="w-4 h-4 text-slate-800" />
              <span>จัดการข้อมูล & QR Code</span>
            </button>
          )}

          {canAccess('admin_damaged') && (
            <button
              type="button"
              onClick={() => setActiveTab('damaged')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                activeTab === 'damaged'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <AlertOctagon className="w-4 h-4 text-slate-800" />
              <span>แจ้งชำรุด / เกินกำหนด</span>
            </button>
          )}

          {canAccess('super_policy') && (
            <button
              type="button"
              onClick={() => setActiveTab('policy')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                activeTab === 'policy'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Sliders className="w-4 h-4 text-slate-800" />
              <span>นโยบายระบบ</span>
            </button>
          )}
        </nav>

        {/* Footer info in sidebar */}
        <div className="p-4 border-t border-slate-100 text-center">
          <p className="text-[11px] text-slate-400">คณะวิทยาศาสตร์และเทคโนโลยี</p>
          <p className="text-[10px] text-slate-400 font-semibold mt-0.5">มทร.ธัญบุรี</p>
        </div>
      </aside>

      {/* 2. MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="border-b border-slate-200 bg-white sticky top-0 z-40 shadow-xs h-16 flex items-center justify-end px-6 sm:px-8">
          <div className="flex items-center gap-3">
            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-slate-100 text-blue-600 hover:text-blue-700 text-xs sm:text-sm font-semibold transition-all cursor-pointer"
              >
                <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">
                  <UserCircle2 className="w-5 h-5" />
                </div>
                <span className="text-slate-800 font-bold">{user?.name}</span>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>

              {/* Dropdown Menu */}
              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white border border-slate-200 shadow-lg py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-xs text-slate-400 font-medium">เข้าสู่ระบบในชื่อ</p>
                    <p className="text-xs font-bold text-slate-800 truncate">{user?.name}</p>
                    <p className="text-[11px] text-blue-600 font-semibold mt-0.5">
                      นักศึกษา / ผู้ใช้ทั่วไป ({user?.student_id})
                    </p>
                  </div>

                  <button
                    onClick={() => { setActiveTab('history'); setIsDropdownOpen(false); }}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                  >
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>ประวัติการยืม-คืนของฉัน</span>
                  </button>

                  <div className="border-t border-slate-100 my-1" />

                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs text-red-600 hover:bg-red-50 transition-colors cursor-pointer text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>ออกจากระบบ</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="p-6 sm:p-8 flex-1 space-y-6">
          {/* Quick Selection Cards (3 การ์ดฟังก์ชันหลักของผู้ใช้) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {/* 1. จองและยื่นคำขอยืมล่วงหน้า */}
            <div 
              onClick={() => setActiveTab('reserve')}
              className={`p-6 rounded-2xl border transition-all cursor-pointer group ${
                activeTab === 'reserve'
                  ? 'bg-blue-50/50 border-blue-400 shadow-sm ring-2 ring-blue-400/20'
                  : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-md'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 mb-4 group-hover:scale-105 transition-all">
                <Calendar className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-slate-900 text-base">จองและยื่นคำขอยืมล่วงหน้า</h4>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">กำหนดช่วงวัน-เวลาที่ต้องการรับและส่งคืน</p>
            </div>

            {/* 2. การคืนอุปกรณ์ (เพิ่มใหม่) */}
            <div 
              onClick={() => setActiveTab('return')}
              className={`p-6 rounded-2xl border transition-all cursor-pointer group ${
                activeTab === 'return'
                  ? 'bg-blue-50/50 border-blue-400 shadow-sm ring-2 ring-blue-400/20'
                  : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-md'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-4 group-hover:scale-105 transition-all">
                <RotateCcw className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-slate-900 text-base">การคืนอุปกรณ์</h4>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">ยื่นคำขอส่งคืน หรือสแกน QR เพื่อคืนอุปกรณ์เข้าแล็บ</p>
            </div>

            {/* 3. แจ้งอุปกรณ์ชำรุด/มีปัญหา */}
            <div 
              onClick={() => setActiveTab('report')}
              className={`p-6 rounded-2xl border transition-all cursor-pointer group ${
                activeTab === 'report'
                  ? 'bg-rose-50/50 border-rose-400 shadow-sm ring-2 ring-rose-400/20'
                  : 'bg-white border-slate-200 hover:border-rose-300 hover:shadow-md'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mb-4 group-hover:scale-105 transition-all">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-slate-900 text-base">แจ้งอุปกรณ์ชำรุด/มีปัญหา</h4>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">แจ้งเตือนเจ้าหน้าที่เมื่อเกิดปัญหาระหว่างใช้งาน</p>
            </div>
          </div>

          {/* สรุปสถานะการยืมของนักศึกษา */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">อุปกรณ์ที่กำลังยืม</span>
                <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <p className="text-3xl font-black text-slate-900 mt-3">0</p>
              <p className="text-xs text-slate-400 mt-1 font-medium">ไม่มีรายการที่ต้องส่งคืนวันนี้</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">คำขอที่รออนุมัติ</span>
                <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <p className="text-3xl font-black text-slate-900 mt-3">0</p>
              <p className="text-xs text-slate-400 mt-1 font-medium">เจ้าหน้าที่จะตรวจสอบคำขอภายใน 24 ชม.</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">ประวัติการยืมทั้งหมด</span>
                <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                  <CheckCircle className="w-4 h-4" />
                </div>
              </div>
              <p className="text-3xl font-black text-slate-900 mt-3">0</p>
              <p className="text-xs text-slate-400 mt-1 font-medium">ประวัติการคืนตรงเวลา 100%</p>
            </div>
          </div>

          {/* Section Detail View ตามแท็บที่เลือก */}

          {/* แท็บ: จองยืมอุปกรณ์ */}
          {activeTab === 'reserve' && (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs text-center py-14">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4 border border-blue-100">
                <Calendar className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">ฟอร์มจองและยื่นคำขอยืมล่วงหน้า</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 leading-relaxed">
                เลือกอุปกรณ์ที่ต้องการ พร้อมระบุช่วงวันและเวลาที่ต้องการรับ-ส่งคืน
              </p>
            </div>
          )}

          {/* แท็บ: การคืนอุปกรณ์ (สร้าง UI สวยงามตามระบบ FabLab) */}
          {activeTab === 'return' && (
            <div className="space-y-6">
              {/* Header Box */}
              <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
                      <RotateCcw className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-slate-900 tracking-tight">
                        ระบบการคืนอุปกรณ์ FabLab
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">
                        รายการอุปกรณ์ที่คุณกำลังถือครอง และขั้นตอนการส่งมอบคืนห้องปฏิบัติการ
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setReturnSuccess('เปิดโหมดสแกน QR หน้าเคาน์เตอร์ FabLab สำเร็จ');
                      setTimeout(() => setReturnSuccess(null), 3000);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                  >
                    <Scan className="w-4 h-4 text-blue-400" />
                    <span>สแกน QR จุดคืนอุปกรณ์</span>
                  </button>
                </div>
              </div>

              {returnSuccess && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2.5 shadow-xs">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>{returnSuccess}</span>
                </div>
              )}

              {/* Status / Active Borrowed List */}
              <div className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-xs">
                <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-indigo-600" />
                    <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                      อุปกรณ์ที่กำลังอยู่ในความครอบครอง
                    </span>
                  </div>
                  <span className="text-xs font-bold text-slate-500">0 รายการ</span>
                </div>

                <div className="py-16 text-center text-slate-400 font-medium text-xs px-6">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto mb-3">
                    <CheckCircle className="w-7 h-7 text-emerald-500" />
                  </div>
                  <p className="text-sm font-bold text-slate-700">ไม่มีอุปกรณ์ที่ค้างส่งคืนในขณะนี้</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                    เมื่อคุณได้รับมอบอุปกรณ์จากเจ้าหน้าที่ รายการอุปกรณ์และกำหนดส่งคืนจะปรากฏที่นี่ เพื่อให้คุณยื่นส่งคืนได้อย่างสะดวก
                  </p>
                </div>
              </div>

              {/* Guidelines Card */}
              <div className="p-5 rounded-2xl bg-blue-50/70 border border-blue-200/70 flex items-start gap-3.5">
                <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-xs text-blue-900 leading-relaxed">
                  <p className="font-bold text-sm mb-0.5">ขั้นตอนและข้อปฏิบัติในการส่งคืนอุปกรณ์:</p>
                  <ul className="list-disc list-inside space-y-1 text-slate-700 mt-1">
                    <li>ตรวจสอบอุปกรณ์ให้อยู่ในสภาพสมบูรณ์ พร้อมอุปกรณ์ต่อพ่วงครบถ้วน</li>
                    <li>ส่งมอบอุปกรณ์ให้เจ้าหน้าที่ประจำห้องปฏิบัติการ FabLab RMUTT เพื่อให้เจ้าหน้าที่ตรวจสอบสภาพ</li>
                    <li>เจ้าหน้าที่จะทำการสแกน QR Code เพื่อบันทึกการรับคืนและปรับปรุงสถานะในระบบทันที</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* แท็บ: ประวัติการยืม-คืน */}
          {activeTab === 'history' && (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs text-center py-14">
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-4 border border-indigo-100">
                <Clock className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">ประวัติการยืม-คืนของตนเอง</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 leading-relaxed">
                ตรวจสอบสถานะคำขอที่เคยยื่น วันที่รับ-ส่งคืน และประวัติการใช้งานย้อนหลัง
              </p>
            </div>
          )}

          {/* แท็บ: แจ้งอุปกรณ์ชำรุด */}
          {activeTab === 'report' && (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs text-center py-14">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 border border-rose-100">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">แบบฟอร์มแจ้งอุปกรณ์ชำรุดหรือมีปัญหา</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 leading-relaxed">
                รายงานปัญหาหรือความเสียหายของอุปกรณ์ระหว่างการใช้งาน เพื่อให้เจ้าหน้าที่ตรวจสอบ
              </p>
            </div>
          )}

          {/* แท็บ: รายการอุปกรณ์ (กรณีได้รับสิทธิ์พิเศษ) */}
          {activeTab === 'catalog' && (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs text-center py-14">
              <Search className="w-12 h-12 text-blue-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">รายการอุปกรณ์ในห้องปฏิบัติการ FabLab</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                โมดูลค้นหา แคตตาล็อกอุปกรณ์ กรองตามหมวดหมู่ และตรวจสอบสถานะพร้อมใช้งานแบบเรียลไทม์
              </p>
            </div>
          )}

          {activeTab === 'policy' && <PolicySettingsView />}
          {activeTab === 'equipment' && <EquipmentManagementView />}
        </main>
      </div>
    </div>
  );
}
