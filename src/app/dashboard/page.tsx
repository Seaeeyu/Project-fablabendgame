'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LogOut, Wrench, Calendar, Clock, CheckCircle, Package, 
  ChevronDown, UserCircle2, Search, AlertTriangle, Layers,
  CalendarDays, FileText, CheckSquare, PackageCheck, QrCode, AlertOctagon, Sliders, LayoutDashboard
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
    'catalog' | 'reserve' | 'history' | 'report' |
    'approvals' | 'handover' | 'equipment' | 'damaged' | 'policy' | 'dashboard'
  >('catalog');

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
      catalog: 'user_catalog',
      reserve: 'user_reserve',
      history: 'user_history',
      report: 'user_report',
      approvals: 'admin_approvals',
      handover: 'admin_handover',
      equipment: 'admin_equipment',
      damaged: 'admin_damaged',
      policy: 'super_policy',
      dashboard: 'super_dashboard',
    };
    if (!canAccess(tabMap[activeTab])) {
      const allTabs = ['catalog', 'reserve', 'history', 'report', 'approvals', 'handover', 'equipment', 'damaged', 'policy', 'dashboard'] as const;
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
      {/* 1. SIDEBAR (โครงสร้างเดียวกับ Super Admin) */}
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

        {/* Sidebar Navigation (ฟังก์ชันของ User ตามขอบเขตบทที่ 1) */}
        <nav className="p-4 space-y-1.5 flex-1">
          {/* เมนูที่ 1: รายการอุปกรณ์ทั้งหมด */}
          {canAccess('user_catalog') && (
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
          )}

          {/* เมนูที่ 2: จองยืมอุปกรณ์ล่วงหน้า */}
          {canAccess('user_reserve') && (
            <>
              {canAccess('user_catalog') && <div className="border-t border-slate-100 my-2" />}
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
            </>
          )}

          {/* เมนูที่ 3: ประวัติการยืม-คืน */}
          {canAccess('user_history') && (
            <>
              {(canAccess('user_catalog') || canAccess('user_reserve')) && <div className="border-t border-slate-100 my-2" />}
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
              {(canAccess('user_catalog') || canAccess('user_reserve') || canAccess('user_history')) && <div className="border-t border-slate-100 my-2" />}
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
        {/* Top Header: ชิดริมขวาสุดเหมือน Super Admin */}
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
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors text-left"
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

        {/* Content Body (คงข้อมูลเดิมของ User ไว้ทั้งหมด) */}
        <main className="p-6 sm:p-8 flex-1 space-y-6">
          {/* Quick Selection Cards (3 การ์ดฟังก์ชันของนักศึกษาตามภาพเดิม) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {/* 1. ดูรายการอุปกรณ์ทั้งหมด */}
            <div 
              onClick={() => setActiveTab('catalog')}
              className={`p-6 rounded-2xl border transition-all cursor-pointer group ${
                activeTab === 'catalog'
                  ? 'bg-blue-50/50 border-blue-400 shadow-sm ring-2 ring-blue-400/20'
                  : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-md'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 mb-4 group-hover:scale-105 transition-all">
                <Search className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-slate-900 text-base">ดูรายการอุปกรณ์ทั้งหมด</h4>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">ตรวจสอบสถานะแบบเรียลไทม์ (ว่าง, ถูกยืม, ชำรุด)</p>
            </div>

            {/* 2. จองและยื่นคำขอยืมล่วงหน้า */}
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

          {/* สรุปสถานะการยืมของนักศึกษา (3 Cards ข้อมูลเดิม) */}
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
          {activeTab === 'catalog' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-14">
              <Search className="w-12 h-12 text-blue-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">รายการอุปกรณ์ในห้องปฏิบัติการ FabLab</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                โมดูลค้นหา แคตตาล็อกอุปกรณ์ กรองตามหมวดหมู่ และตรวจสอบสถานะพร้อมใช้งานแบบเรียลไทม์
              </p>
            </div>
          )}

          {activeTab === 'reserve' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-14">
              <Calendar className="w-12 h-12 text-blue-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">ฟอร์มจองและยื่นคำขอยืมล่วงหน้า</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                เลือกอุปกรณ์ที่ต้องการ พร้อมระบุช่วงวันและเวลาที่ต้องการรับ-ส่งคืน
              </p>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-14">
              <Clock className="w-12 h-12 text-indigo-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">ประวัติการยืม-คืนของตนเอง</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                ตรวจสอบสถานะคำขอที่เคยยื่น วันที่รับ-ส่งคืน และประวัติการใช้งานย้อนหลัง
              </p>
            </div>
          )}

          {activeTab === 'report' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-14">
              <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">แบบฟอร์มแจ้งอุปกรณ์ชำรุดหรือมีปัญหา</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                รายงานปัญหาหรือความเสียหายของอุปกรณ์ระหว่างการใช้งาน เพื่อให้เจ้าหน้าที่ตรวจสอบ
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
