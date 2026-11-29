'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, Wrench, Calendar, Clock, CheckCircle, Package, Sparkles } from 'lucide-react';

export default function UserDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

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
  }, [router]);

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
    <div className="min-h-screen bg-[#f3f4f8] text-slate-800 flex flex-col">
      {/* Top Navigation */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md sticky top-0 z-50 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center text-blue-600 shadow-xs">
              <Wrench className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">FABLAB RMUTT</h1>
              <p className="text-xs text-slate-500 font-medium">ระบบจัดการอุปกรณ์ห้องปฏิบัติการ</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-slate-800">{user?.name}</p>
              <p className="text-xs text-blue-600 font-medium">นักศึกษา / ผู้ใช้งานทั่วไป ({user?.student_id})</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 border border-slate-200 hover:border-red-200 text-xs font-semibold transition-all cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">
        {/* Welcome Banner */}
        <div className="p-6 sm:p-7 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50/30 to-white border border-blue-100 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100/80 text-blue-700 border border-blue-200/60 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                User Portal
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
                ยินดีต้อนรับ, {user?.name}
              </h2>
              <p className="text-slate-600 text-sm mt-1.5 font-medium leading-relaxed">
                คุณสามารถค้นหาอุปกรณ์ ตรวจสอบสถานะความพร้อมใช้งาน และยื่นคำขอยืมล่วงหน้าได้ที่นี่
              </p>
            </div>
            <div className="flex gap-3">
              <button className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition-all flex items-center gap-2 cursor-pointer">
                <Calendar className="w-4 h-4" />
                จองยืมอุปกรณ์ใหม่
              </button>
            </div>
          </div>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">อุปกรณ์ที่กำลังยืม</span>
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <Package className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-black text-slate-900 mt-3">0</p>
            <p className="text-xs text-slate-500 mt-1 font-medium">ไม่มีรายการที่ต้องส่งคืนวันนี้</p>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">คำขอที่รออนุมัติ</span>
              <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-black text-slate-900 mt-3">0</p>
            <p className="text-xs text-slate-500 mt-1 font-medium">เจ้าหน้าที่จะตรวจสอบคำขอภายใน 24 ชม.</p>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">ประวัติการยืมทั้งหมด</span>
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-black text-slate-900 mt-3">0</p>
            <p className="text-xs text-slate-500 mt-1 font-medium">ประวัติการคืนตรงเวลา 100%</p>
          </div>
        </div>

        {/* Quick Menu */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-4">ฟังก์ชันสำหรับผู้ใช้งานทั่วไป (ตามขอบเขตบทที่ 1)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/30 transition-all cursor-pointer">
              <h4 className="font-bold text-slate-900 text-sm">🔍 ดูรายการอุปกรณ์ทั้งหมด</h4>
              <p className="text-xs text-slate-500 mt-1 font-medium leading-relaxed">ตรวจสอบสถานะแบบเรียลไทม์ (ว่าง, ถูกยืม, ชำรุด)</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/30 transition-all cursor-pointer">
              <h4 className="font-bold text-slate-900 text-sm">📅 จองและยื่นคำขอยืมล่วงหน้า</h4>
              <p className="text-xs text-slate-500 mt-1 font-medium leading-relaxed">กำหนดช่วงวัน-เวลาที่ต้องการรับและส่งคืน</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/30 transition-all cursor-pointer">
              <h4 className="font-bold text-slate-900 text-sm">⚠️ แจ้งอุปกรณ์ชำรุด/มีปัญหา</h4>
              <p className="text-xs text-slate-500 mt-1 font-medium leading-relaxed">แจ้งเตือนเจ้าหน้าที่เมื่อเกิดปัญหาระหว่างใช้งาน</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
