'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LogOut, ShieldCheck, CheckSquare, PackageCheck, 
  AlertOctagon, QrCode, Wrench, Package,
  ChevronDown, UserCircle2, Clock, CheckCircle2, AlertTriangle, Layers,
  Search, Calendar, Sliders, LayoutDashboard, Users
} from 'lucide-react';
import PolicySettingsView from '@/components/PolicySettingsView';

export default function AdminDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [permissions, setPermissions] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<
    'approvals' | 'handover' | 'equipment' | 'damaged' | 
    'catalog' | 'reserve' | 'history' | 'report' |
    'policy' | 'dashboard'
  >('approvals');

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
        if (data.user.role !== 'ADMIN' && data.user.role !== 'SUPER_ADMIN') {
          router.push('/dashboard');
          return;
        }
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
    return permissions[menuKey].roles?.includes(user?.role || 'ADMIN');
  };

  useEffect(() => {
    if (!permissions) return;
    const tabMap: Record<string, string> = {
      approvals: 'admin_approvals',
      handover: 'admin_handover',
      equipment: 'admin_equipment',
      damaged: 'admin_damaged',
      catalog: 'user_catalog',
      reserve: 'user_reserve',
      history: 'user_history',
      report: 'user_report',
      policy: 'super_policy',
      dashboard: 'super_dashboard',
    };
    if (!canAccess(tabMap[activeTab])) {
      const allTabs = ['approvals', 'handover', 'equipment', 'damaged', 'policy', 'dashboard', 'catalog', 'reserve', 'history', 'report'];
      const available = allTabs.find((t) => canAccess(tabMap[t]));
      if (available) setActiveTab(available as any);
    }
  }, [permissions]);

  const handleLogout = async () => {
    await fetch('/api/auth/me', { method: 'POST' });
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-slate-600 font-medium text-sm">
        กำลังโหลดข้อมูลเจ้าหน้าที่...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f3f4f8] text-slate-800 flex">
      {/* 1. SIDEBAR (นำ Dashboard ออกแล้ว มี 4 เมนูหลักตามงานของเจ้าหน้าที่) */}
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
              ระบบเจ้าหน้าที่ดูแลห้อง FabLab
            </p>
          </div>
        </div>

        {/* Sidebar Navigation */}
        <nav className="p-4 space-y-1.5 flex-1 overflow-y-auto">
          {/* เมนูที่ 1: อนุมัติคำขอยืม */}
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

          {/* เมนูที่ 2: ส่งมอบ - รับคืน */}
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

          {/* เมนูที่ 3: จัดการข้อมูล & QR Code */}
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

          {/* เมนูที่ 4: แจ้งชำรุด / เกินกำหนด */}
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

          {/* หมวดหมู่: การบริหารระบบ (หากได้รับสิทธิ์) */}
          {(canAccess('super_dashboard') || canAccess('super_policy') || canAccess('super_roles')) && (
            <div className="pt-2 pb-1 border-t border-slate-100 my-1.5">
              <p className="px-3 py-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                การบริหารระบบ
              </p>
            </div>
          )}

          {canAccess('super_dashboard') && (
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 text-slate-800" />
              <span>Dashboard ภาพรวม</span>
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

          {canAccess('super_roles') && (
            <Link
              href="/super-admin/users"
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100 transition-all text-left cursor-pointer"
            >
              <Users className="w-4 h-4 text-slate-700" />
              <span>จัดการสิทธิ์ผู้ใช้ (RBAC)</span>
            </Link>
          )}

          {/* หมวดหมู่: เมนูของผู้ใช้ (กรณีที่ Super Admin ให้สิทธิ์แก่ Admin) */}
          {(canAccess('user_catalog') || canAccess('user_reserve') || canAccess('user_history') || canAccess('user_report')) && (
            <div className="pt-3 pb-1 border-t border-slate-100 my-1.5">
              <p className="px-3 py-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                เมนูผู้ใช้งาน (User)
              </p>
            </div>
          )}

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
              <span>รายการอุปกรณ์ (User)</span>
            </button>
          )}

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
              <span>จองยืมอุปกรณ์ (User)</span>
            </button>
          )}

          {canAccess('user_history') && (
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
              <span>ประวัติการยืม-คืน (User)</span>
            </button>
          )}

          {canAccess('user_report') && (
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
              <span>แจ้งอุปกรณ์ชำรุด (User)</span>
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
        {/* Top Header: Aligned to far right */}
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
                      เจ้าหน้าที่ดูแลห้องปฏิบัติการ (Admin)
                    </p>
                  </div>

                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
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
          {/* Quick Selection Cards ด้านบน (กดสลับแท็บได้) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div 
              onClick={() => setActiveTab('approvals')}
              className={`p-5 rounded-2xl border transition-all cursor-pointer group ${
                activeTab === 'approvals' 
                  ? 'bg-blue-50/50 border-blue-400 shadow-sm ring-2 ring-blue-400/20' 
                  : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-md'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 mb-3 group-hover:scale-105 transition-all">
                <CheckSquare className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">อนุมัติคำขอยืม</h4>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">ตรวจสอบคำขอยืมจากนักศึกษา</p>
            </div>

            <div 
              onClick={() => setActiveTab('handover')}
              className={`p-5 rounded-2xl border transition-all cursor-pointer group ${
                activeTab === 'handover' 
                  ? 'bg-emerald-50/50 border-emerald-400 shadow-sm ring-2 ring-emerald-400/20' 
                  : 'bg-white border-slate-200 hover:border-emerald-300 hover:shadow-md'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 mb-3 group-hover:scale-105 transition-all">
                <PackageCheck className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">ส่งมอบ - รับคืน</h4>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">บันทึกตรวจสภาพหลังรับคืน</p>
            </div>

            <div 
              onClick={() => setActiveTab('equipment')}
              className={`p-5 rounded-2xl border transition-all cursor-pointer group ${
                activeTab === 'equipment' 
                  ? 'bg-purple-50/50 border-purple-400 shadow-sm ring-2 ring-purple-400/20' 
                  : 'bg-white border-slate-200 hover:border-purple-300 hover:shadow-md'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 mb-3 group-hover:scale-105 transition-all">
                <QrCode className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">จัดการข้อมูล & QR Code</h4>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">เพิ่ม แก้ไข พิมพ์ป้าย QR Code</p>
            </div>

            <div 
              onClick={() => setActiveTab('damaged')}
              className={`p-5 rounded-2xl border transition-all cursor-pointer group ${
                activeTab === 'damaged' 
                  ? 'bg-rose-50/50 border-rose-400 shadow-sm ring-2 ring-rose-400/20' 
                  : 'bg-white border-slate-200 hover:border-rose-300 hover:shadow-md'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mb-3 group-hover:scale-105 transition-all">
                <AlertOctagon className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">แจ้งชำรุด / เกินกำหนด</h4>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">ติดตามรายการเสียหาย/เลยกำหนด</p>
            </div>
          </div>

          {/* Section Panels ตามแท็บที่เลือก */}
          {activeTab === 'approvals' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4 border border-blue-100">
                <CheckSquare className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">ระบบอนุมัติคำขอยืม (Approval System)</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                โมดูลตรวจสอบและอนุมัติ/ปฏิเสธรายการยืมจากนักศึกษา พร้อมสำหรับการพัฒนาตารางรายการคำขอในขั้นตอนถัดไป
              </p>
            </div>
          )}

          {activeTab === 'handover' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 border border-emerald-100">
                <PackageCheck className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">ระบบส่งมอบและรับคืนอุปกรณ์</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                บันทึกการส่งมอบอุปกรณ์ และตรวจสอบสภาพความสมบูรณ์หลังรับคืน
              </p>
            </div>
          )}

          {activeTab === 'equipment' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto mb-4 border border-purple-100">
                <QrCode className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">จัดการข้อมูลอุปกรณ์และพิมพ์ QR Code</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                เพิ่ม แก้ไข ลบข้อมูลอุปกรณ์ กำหนดหมวดหมู่ สต็อก และพิมพ์ป้าย QR Code
              </p>
            </div>
          )}

          {activeTab === 'damaged' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 border border-rose-100">
                <AlertOctagon className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">รายงานอุปกรณ์ชำรุดและติดตามเกินกำหนด</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                ติดตามรายการยืมที่เกินกำหนดส่ง และจัดการข้อมูลอุปกรณ์ที่ชำรุดหรือสูญหาย
              </p>
            </div>
          )}
          {activeTab === 'policy' && <PolicySettingsView />}

          {activeTab === 'catalog' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <Search className="w-12 h-12 text-blue-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">รายการอุปกรณ์ในห้องปฏิบัติการ FabLab</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">แสดงรายการอุปกรณ์ เครื่องมือ และสถานะความพร้อมใช้งาน</p>
            </div>
          )}

          {activeTab === 'reserve' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <Calendar className="w-12 h-12 text-blue-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">จองยืมอุปกรณ์</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">ส่งคำขอจองอุปกรณ์ล่วงหน้า</p>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <Clock className="w-12 h-12 text-blue-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">ประวัติการยืม-คืน</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">ประวัติการทำรายการยืม-คืนอุปกรณ์</p>
            </div>
          )}

          {activeTab === 'report' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">แจ้งอุปกรณ์ชำรุด</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">บันทึกแจ้งปัญหาหรือความเสียหายของอุปกรณ์</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
