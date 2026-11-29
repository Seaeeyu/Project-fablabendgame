'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LogOut, Users, Sliders, BarChart3, 
  ArrowRight, ChevronDown, UserCircle2, Wrench,
  LayoutDashboard, Package, ShieldCheck, CheckCircle2,
  Clock, AlertTriangle, ArrowUpRight, CheckSquare, TrendingUp,
  Activity, Layers, CalendarDays, RefreshCw, Search, Calendar,
  PackageCheck, QrCode, AlertOctagon, RotateCcw
} from 'lucide-react';
import PolicySettingsView from '@/components/PolicySettingsView';
import EquipmentManagementView from '@/components/EquipmentManagementView';

export default function SuperAdminDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [permissions, setPermissions] = useState<any>(null);

  // Tab State ครอบคลุมเมนูทั้งหมดของ Super Admin, Admin และ User
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'equipment' | 'policy' | 
    // เมนูของ Admin
    'approvals' | 'handover' | 'admin_equip' | 'damaged' |
    // เมนูของ User
    'user_catalog' | 'user_reserve' | 'user_return' | 'user_history' | 'user_report'
  >('dashboard');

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
        if (data.user.role !== 'SUPER_ADMIN') {
          router.push(data.user.role === 'ADMIN' ? '/admin' : '/dashboard');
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
    return permissions[menuKey].roles?.includes('SUPER_ADMIN');
  };

  useEffect(() => {
    if (!permissions) return;
    const tabMap: Record<string, string> = {
      dashboard: 'super_dashboard',
      policy: 'super_policy',
      approvals: 'admin_approvals',
      handover: 'admin_handover',
      admin_equip: 'admin_equipment',
      damaged: 'admin_damaged',
      user_catalog: 'user_catalog',
      user_reserve: 'user_reserve',
      user_return: 'user_return',
      user_history: 'user_history',
      user_report: 'user_report',
    };
    if (!canAccess(tabMap[activeTab])) {
      const allTabs = ['dashboard', 'policy', 'approvals', 'handover', 'admin_equip', 'damaged', 'user_catalog', 'user_reserve', 'user_return', 'user_history', 'user_report'];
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
        กำลังโหลดข้อมูลผู้ดูแลสูงสุด...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f3f4f8] text-slate-800 flex">
      {/* 1. SIDEBAR (รวมเมนูทั้งหมดของ Super Admin, Admin, และ User) */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 min-h-screen sticky top-0 h-screen z-30">
        {/* Logo & System Name */}
        <div className="p-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-md shadow-purple-500/20 shrink-0">
            <Wrench className="w-5 h-5" />
          </div>
          <div className="overflow-hidden">
            <h1 className="text-sm font-extrabold text-slate-900 leading-tight tracking-tight truncate">
              FABLAB RMUTT
            </h1>
            <p className="text-[11px] text-purple-600 font-bold truncate">
              SUPER ADMINISTRATOR
            </p>
          </div>
        </div>

        {/* Sidebar Navigation */}
        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          {/* หมวดหมู่: ผู้ดูแลสูงสุด (Super Admin) */}
          {(canAccess('super_dashboard') || canAccess('super_policy')) && (
            <p className="px-3 py-1.5 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
              การบริหารระบบ
            </p>
          )}

          {canAccess('super_dashboard') && (
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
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
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'policy'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Sliders className="w-4 h-4 text-slate-800" />
              <span>นโยบายระบบ</span>
            </button>
          )}

          {/* หมวดหมู่: ฟังก์ชันเจ้าหน้าที่ (Admin Modules) */}
          {(canAccess('admin_approvals') || canAccess('admin_handover') || canAccess('admin_equipment') || canAccess('admin_damaged')) && (
            <div className="pt-3 pb-1 border-t border-slate-100 my-1.5">
              <p className="px-3 py-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                งานเจ้าหน้าที่ (Admin)
              </p>
            </div>
          )}

          {canAccess('admin_approvals') && (
            <button
              type="button"
              onClick={() => setActiveTab('approvals')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'approvals'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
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
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'handover'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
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
              onClick={() => setActiveTab('admin_equip')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'admin_equip'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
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
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'damaged'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <AlertOctagon className="w-4 h-4 text-slate-800" />
              <span>แจ้งชำรุด / เกินกำหนด</span>
            </button>
          )}

          {/* หมวดหมู่: ฟังก์ชันผู้ใช้งาน (User Modules) */}
          {(canAccess('user_catalog') || canAccess('user_reserve') || canAccess('user_return') || canAccess('user_history') || canAccess('user_report')) && (
            <div className="pt-3 pb-1 border-t border-slate-100 my-1.5">
              <p className="px-3 py-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                งานผู้ใช้ทั่วไป (User)
              </p>
            </div>
          )}

          {canAccess('user_catalog') && (
            <button
              type="button"
              onClick={() => setActiveTab('user_catalog')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'user_catalog'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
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
              onClick={() => setActiveTab('user_reserve')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'user_reserve'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Calendar className="w-4 h-4 text-slate-800" />
              <span>จองยืมอุปกรณ์ (User)</span>
            </button>
          )}

          {canAccess('user_return') && (
            <button
              type="button"
              onClick={() => setActiveTab('user_return')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'user_return'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <RotateCcw className="w-4 h-4 text-slate-800" />
              <span>การคืนอุปกรณ์ (User)</span>
            </button>
          )}

          {canAccess('user_history') && (
            <button
              type="button"
              onClick={() => setActiveTab('user_history')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'user_history'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-4 h-4 text-slate-800" />
              <span>ประวัติยืม-คืน (User)</span>
            </button>
          )}

          {canAccess('user_report') && (
            <button
              type="button"
              onClick={() => setActiveTab('user_report')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                activeTab === 'user_report'
                  ? 'bg-[#90cdf4] text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <AlertTriangle className="w-4 h-4 text-slate-800" />
              <span>แจ้งชำรุด (User)</span>
            </button>
          )}
        </nav>

        {/* Footer info in sidebar */}
        <div className="p-3.5 border-t border-slate-100 text-center">
          <p className="text-[11px] text-slate-400">คณะวิทยาศาสตร์และเทคโนโลยี</p>
          <p className="text-[10px] text-slate-400 font-semibold mt-0.5">มทร.ธัญบุรี</p>
        </div>
      </aside>

      {/* 2. MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="border-b border-slate-200 bg-white sticky top-0 z-40 shadow-xs h-16 flex items-center justify-end px-6 sm:px-8">
          <div className="flex items-center gap-3">
            {/* Manage Roles Button */}
            {canAccess('super_roles') && (
              <Link
                href="/super-admin/users"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-blue-500 bg-white hover:bg-blue-50 text-blue-600 text-xs sm:text-sm font-semibold transition-all shadow-xs cursor-pointer"
              >
                <Users className="w-4 h-4 text-blue-600" />
                <span>Manage Roles</span>
              </Link>
            )}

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
                    <p className="text-[11px] text-purple-600 font-semibold mt-0.5">
                      ผู้ดูแลระบบสูงสุด (Super Admin)
                    </p>
                  </div>

                  {canAccess('super_roles') && (
                    <>
                      <Link
                        href="/super-admin/users"
                        onClick={() => setIsDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <Users className="w-4 h-4 text-slate-500" />
                        <span>จัดการสิทธิ์ผู้ใช้งาน (RBAC)</span>
                      </Link>

                      <div className="border-t border-slate-100 my-1" />
                    </>
                  )}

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
          {/* TAB 1: Dashboard ภาพรวม */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Top Row: 4 Key Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">อุปกรณ์ทั้งหมด</span>
                    <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                      <Package className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2 mt-3">
                    <span className="text-2xl font-black text-slate-900">48</span>
                    <span className="text-xs text-slate-400 font-medium">รายการ</span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-emerald-600 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>พร้อมใช้งาน 41 ชิ้น</span>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">กำลังถูกยืม</span>
                    <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                      <Layers className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2 mt-3">
                    <span className="text-2xl font-black text-slate-900">5</span>
                    <span className="text-xs text-slate-400 font-medium">รายการ</span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-blue-600 font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    <span>กำหนดส่งคืนวันนี้ 2 รายการ</span>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">คำขอรออนุมัติ</span>
                    <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                      <Clock className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2 mt-3">
                    <span className="text-2xl font-black text-slate-900">3</span>
                    <span className="text-xs text-slate-400 font-medium">คำขอ</span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-amber-600 font-semibold">
                    <span>รอเจ้าหน้าที่ตรวจสอบ</span>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">แจ้งซ่อม / ชำรุด</span>
                    <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2 mt-3">
                    <span className="text-2xl font-black text-slate-900">2</span>
                    <span className="text-xs text-slate-400 font-medium">รายการ</span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-rose-600 font-semibold">
                    <span>3D Printer #02 กำลังซ่อม</span>
                  </div>
                </div>
              </div>

              {/* Middle Row: 2 Big Panels */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">สถานะอุปกรณ์ในห้องปฏิบัติการ FabLab</h3>
                      <p className="text-xs text-slate-500">สัดส่วนความพร้อมใช้งานตามเวลาจริง</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
                      ระบบพร้อมให้บริการ
                    </span>
                  </div>

                  <div className="space-y-2 pt-2">
                    <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
                      <div style={{ width: '85%' }} className="bg-emerald-500" />
                      <div style={{ width: '10%' }} className="bg-blue-500" />
                      <div style={{ width: '5%' }} className="bg-rose-500" />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 pt-1 font-medium">
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> ว่างพร้อมใช้ (85%)</span>
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> ถูกยืมใช้งาน (10%)</span>
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> ชำรุด/ส่งซ่อม (5%)</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                      อุปกรณ์ที่มีการยืมใช้งานสูงสุด (Top 4 Borrowed)
                    </h4>
                    <div className="space-y-2.5">
                      {[
                        { name: 'เครื่องพิมพ์ 3 มิติ (3D Printer Creality Ender-3 V3)', category: 'เครื่องจักร/เครื่องพิมพ์', count: 28 },
                        { name: 'เครื่องตัดเลเซอร์ (Laser Cutting Machine CO2 60W)', category: 'เครื่องตัด/ขึ้นรูป', count: 24 },
                        { name: 'กล้องดิจิตอลและชุดไฟสตูดิโอ (Canon EOS 200D II)', category: 'โสตทัศนูปกรณ์', count: 19 },
                        { name: 'ชุดหัวแร้งบัดกรีและ Oscilloscope ดิจิตอล', category: 'อุปกรณ์อิเล็กทรอนิกส์', count: 15 },
                      ].map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 transition-colors">
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <div>
                              <p className="text-xs font-bold text-slate-800">{item.name}</p>
                              <p className="text-[11px] text-slate-500">{item.category}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-xs font-bold text-blue-600">{item.count} ครั้ง</span>
                            <p className="text-[10px] text-slate-400 font-medium">ยืมสะสมเทอมนี้</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-base font-bold text-slate-900">คำขอยืมล่าสุด</h3>
                    </div>

                    <div className="space-y-3">
                      {[
                        { user: 'นายธนกฤต มงคล', id: '116510400111-2', equip: 'เครื่องพิมพ์ 3D #01', time: '10 นาทีที่แล้ว', status: 'รออนุมัติ' },
                        { user: 'นางสาวกานต์พิชชา สายใจ', id: '116510400222-3', equip: 'ชุดบัดกรี SMD #03', time: '35 นาทีที่แล้ว', status: 'รออนุมัติ' },
                        { user: 'นายปภพ ฤทธิเดช', id: '116510400333-4', equip: 'สว่านแท่นแม่นยำสูง', time: '1 ชม. ที่แล้ว', status: 'อนุมัติแล้ว' },
                        { user: 'นายอัครเดช ทองแท้', id: '116510400444-5', equip: 'กล้องวัดมุมดิจิตอล', time: '2 ชม. ที่แล้ว', status: 'คืนสำเร็จ' },
                      ].map((req, i) => (
                        <div key={i} className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800">{req.user}</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              req.status === 'รออนุมัติ' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                            }`}>{req.status}</span>
                          </div>
                          <p className="text-xs text-slate-600 font-medium">ยืม: {req.equip}</p>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
                            <span>รหัส: {req.id}</span>
                            <span>{req.time}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: นโยบายระบบ */}
          {activeTab === 'policy' && <PolicySettingsView />}

          {/* TAB: อนุมัติคำขอยืม (Admin) */}
          {activeTab === 'approvals' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <CheckSquare className="w-12 h-12 text-blue-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">อนุมัติคำขอยืม (Approval System)</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                เข้าถึงระบบตรวจสอบและอนุมัติ/ปฏิเสธคำขอยืมอุปกรณ์จากนักศึกษาในฐานะ Super Admin
              </p>
            </div>
          )}

          {/* TAB: ส่งมอบ - รับคืน (Admin) */}
          {activeTab === 'handover' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <PackageCheck className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">ระบบส่งมอบและรับคืนอุปกรณ์</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                บันทึกการส่งมอบอุปกรณ์ และตรวจสภาพความสมบูรณ์หลังรับคืน
              </p>
            </div>
          )}

          {/* TAB: จัดการข้อมูล & QR Code (Admin) */}
          {activeTab === 'admin_equip' && <EquipmentManagementView />}

          {/* TAB: แจ้งชำรุด / เกินกำหนด (Admin) */}
          {activeTab === 'damaged' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <AlertOctagon className="w-12 h-12 text-rose-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">รายงานอุปกรณ์ชำรุดและติดตามเกินกำหนด</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                ติดตามรายการยืมที่เกินกำหนดส่ง และจัดการข้อมูลอุปกรณ์ที่ชำรุดหรือสูญหาย
              </p>
            </div>
          )}

          {/* TAB: รายการอุปกรณ์ (User) */}
          {activeTab === 'user_catalog' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <Search className="w-12 h-12 text-blue-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">รายการอุปกรณ์ในห้อง FabLab (มุมมองผู้ใช้)</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                ตรวจสอบความพร้อมใช้งานและข้อมูลสเปกอุปกรณ์แบบที่นักศึกษาเห็น
              </p>
            </div>
          )}

          {/* TAB: จองยืมอุปกรณ์ (User) */}
          {activeTab === 'user_reserve' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <Calendar className="w-12 h-12 text-indigo-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">ระบบจองยืมอุปกรณ์ล่วงหน้า (User)</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                ทดสอบระบบการจองและระบุช่วงวัน-เวลาในการรับและคืนอุปกรณ์
              </p>
            </div>
          )}

          {/* TAB: การคืนอุปกรณ์ (User) */}
          {activeTab === 'user_return' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <RotateCcw className="w-12 h-12 text-blue-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">ระบบการคืนอุปกรณ์ (มุมมองผู้ใช้)</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                ทดสอบหน้าจอสำหรับนักศึกษายื่นคืนอุปกรณ์ หรือสแกน QR เพื่อนำส่งคืนห้องปฏิบัติการ
              </p>
            </div>
          )}

          {/* TAB: ประวัติยืม-คืน (User) */}
          {activeTab === 'user_history' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <Clock className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">ประวัติการยืม-คืน (มุมมองผู้ใช้)</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                รายการประวัติและสถานะการยืมอุปกรณ์ย้อนหลัง
              </p>
            </div>
          )}

          {/* TAB: แจ้งชำรุด (User) */}
          {activeTab === 'user_report' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">แบบฟอร์มแจ้งอุปกรณ์มีปัญหา (User)</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                ทดสอบฟอร์มยื่นรายงานความเสียหายระหว่างใช้งานของนักศึกษา
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
