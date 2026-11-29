'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LogOut, Users, Sliders, BarChart3, 
  ArrowRight, ChevronDown, UserCircle2, Wrench,
  LayoutDashboard, Package, ShieldCheck, CheckCircle2,
  Clock, AlertTriangle, ArrowUpRight, CheckSquare, TrendingUp,
  Activity, Layers, CalendarDays, RefreshCw
} from 'lucide-react';
import PolicySettingsView from '@/components/PolicySettingsView';

export default function SuperAdminDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'equipment' | 'policy'>('dashboard');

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
  }, [router]);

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
              ระบบจัดการอุปกรณ์ FabLab
            </p>
          </div>
        </div>

        {/* 3 Menu Items (Dashboard, การจัดการอุปกรณ์, นโยบายระบบ) */}
        <nav className="p-4 space-y-1.5 flex-1">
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
            <span>Dashboard</span>
          </button>

          <div className="border-t border-slate-100 my-2" />

          <button
            type="button"
            onClick={() => setActiveTab('equipment')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all text-left cursor-pointer ${
              activeTab === 'equipment'
                ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Package className="w-4 h-4 text-slate-600" />
            <span>การจัดการอุปกรณ์</span>
          </button>

          <div className="border-t border-slate-100 my-2" />

          <button
            type="button"
            onClick={() => setActiveTab('policy')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all text-left cursor-pointer ${
              activeTab === 'policy'
                ? 'bg-[#90cdf4] text-slate-900 shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Sliders className="w-4 h-4 text-slate-600" />
            <span>นโยบายระบบ</span>
          </button>
        </nav>

        {/* Footer info in sidebar */}
        <div className="p-4 border-t border-slate-100 text-center">
          <p className="text-[11px] text-slate-400">คณะวิทยาศาสตร์และเทคโนโลยี</p>
          <p className="text-[10px] text-slate-400 font-semibold mt-0.5">มทร.ธัญบุรี</p>
        </div>
      </aside>

      {/* 2. MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header: Manage Roles + User Profile on far right */}
        <header className="border-b border-slate-200 bg-white sticky top-0 z-40 shadow-xs h-16 flex items-center justify-end px-6 sm:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/super-admin/users"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-blue-500 bg-white hover:bg-blue-50 text-blue-600 text-xs sm:text-sm font-semibold transition-all shadow-xs cursor-pointer"
            >
              <Users className="w-4 h-4 text-blue-600" />
              <span>Manage Roles</span>
            </Link>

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

              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white border border-slate-200 shadow-lg py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-xs text-slate-400 font-medium">เข้าสู่ระบบในชื่อ</p>
                    <p className="text-xs font-bold text-slate-800 truncate">{user?.name}</p>
                    <p className="text-[11px] text-purple-600 font-semibold mt-0.5">
                      ผู้ดูแลระบบสูงสุด (Super Admin)
                    </p>
                  </div>
                  
                  <Link
                    href="/super-admin/users"
                    onClick={() => setIsDropdownOpen(false)}
                    className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <Users className="w-4 h-4 text-slate-500" />
                    <span>จัดการสิทธิ์ผู้ใช้งาน (RBAC)</span>
                  </Link>

                  <div className="border-t border-slate-100 my-1" />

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
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Top Row: 4 Key Metric Cards for FabLab System */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. อุปกรณ์ทั้งหมดในห้อง */}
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

                {/* 2. กำลังถูกยืมใช้งาน */}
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

                {/* 3. คำขอรอดำเนินการ */}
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

                {/* 4. อุปกรณ์ชำรุด / มีปัญหา */}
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

              {/* Middle Row: 2 Big Analytic Panels */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left (2 Cols): สรุปสถานะอุปกรณ์ในห้อง FabLab */}
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">สถานะอุปกรณ์ในห้องปฏิบัติการ FabLab</h3>
                      <p className="text-xs text-slate-500">สัดส่วนความพร้อมใช้งานตามเวลาจริง (Real-time Status)</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
                      ระบบพร้อมให้บริการ
                    </span>
                  </div>

                  {/* Progress bar visual */}
                  <div className="space-y-2 pt-2">
                    <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
                      <div style={{ width: '85%' }} className="bg-emerald-500" title="ว่างพร้อมใช้ 85%" />
                      <div style={{ width: '10%' }} className="bg-blue-500" title="กำลังยืม 10%" />
                      <div style={{ width: '5%' }} className="bg-rose-500" title="ชำรุด 5%" />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 pt-1 font-medium">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> ว่างพร้อมใช้ (85%)
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> ถูกยืมใช้งาน (10%)
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> ชำรุด/ส่งซ่อม (5%)
                      </span>
                    </div>
                  </div>

                  {/* Top Popular Equipments Table */}
                  <div className="pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                      อุปกรณ์ที่มีการยืมใช้งานสูงสุด (Top 4 Borrowed)
                    </h4>
                    <div className="space-y-2.5">
                      {[
                        { name: 'เครื่องพิมพ์ 3 มิติ (3D Printer Creality Ender-3 V3)', category: 'เครื่องจักร/เครื่องพิมพ์', count: 28, status: 'ว่าง' },
                        { name: 'เครื่องตัดเลเซอร์ (Laser Cutting Machine CO2 60W)', category: 'เครื่องตัด/ขึ้นรูป', count: 24, status: 'ถูกยืม' },
                        { name: 'กล้องดิจิตอลและชุดไฟสตูดิโอ (Canon EOS 200D II)', category: 'โสตทัศนูปกรณ์', count: 19, status: 'ว่าง' },
                        { name: 'ชุดหัวแร้งบัดกรีและ Oscilloscope ดิจิตอล', category: 'อุปกรณ์อิเล็กทรอนิกส์', count: 15, status: 'ว่าง' },
                      ].map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 transition-colors">
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-center shadow-2xs">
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

                {/* Right (1 Col): รายการคำขอล่าสุด & กิจกรรมในระบบ */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-base font-bold text-slate-900">คำขอยืมล่าสุด</h3>
                      <span className="text-[11px] text-blue-600 font-semibold cursor-pointer hover:underline">
                        ดูทั้งหมด
                      </span>
                    </div>

                    <div className="space-y-3.5">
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
                              req.status === 'รออนุมัติ' 
                                ? 'bg-amber-100 text-amber-700' 
                                : req.status === 'อนุมัติแล้ว' 
                                ? 'bg-blue-100 text-blue-700' 
                                : 'bg-emerald-100 text-emerald-700'
                            }`}>
                              {req.status}
                            </span>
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

                  <div className="mt-4 pt-3 border-t border-slate-100 text-center">
                    <p className="text-[11px] text-slate-400">
                      ข้อมูลจะอัปเดตอัตโนมัติเมื่อมีการทำรายการยืม-คืน
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'equipment' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center py-16">
              <Package className="w-12 h-12 text-blue-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900">ระบบจัดการอุปกรณ์ (Equipment Management)</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                โมดูลจัดการข้อมูลอุปกรณ์ สต็อก หมวดหมู่ และ QR Code ประจำอุปกรณ์ พร้อมสำหรับการพัฒนาในขั้นตอนถัดไป
              </p>
            </div>
          )}

          {activeTab === 'policy' && (
            <PolicySettingsView />
          )}
        </main>
      </div>
    </div>
  );
}
