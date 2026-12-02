'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Camera, ChevronRight, User, CheckCircle2, AlertCircle, Eye, EyeOff, Trash2
} from 'lucide-react';

interface UserProfileViewProps {
  user: any;
  onUserUpdated: (updatedUser: any) => void;
  onLogout: () => void;
}

type ProfileSection = 'name' | 'phone' | 'email' | 'password';

export default function UserProfileView({
  user,
  onUserUpdated,
  onLogout,
}: UserProfileViewProps) {
  const [activeSection, setActiveSection] = useState<ProfileSection>('name');

  // Form States
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Password States
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync user values into form fields
  useEffect(() => {
    if (!user) return;
    const fullName = (user.name || '').trim();
    const spaceIdx = fullName.indexOf(' ');
    if (spaceIdx > 0) {
      setFirstName(fullName.slice(0, spaceIdx).trim());
      setLastName(fullName.slice(spaceIdx + 1).trim());
    } else {
      setFirstName(fullName);
      setLastName('');
    }
    setPhone(user.phone || '');
    setEmail(user.email || '');
  }, [user]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  // ย่อขนาดรูปภาพให้เบาและคมชัดก่อนบันทึก (ไม่บังคับใส่รูป)
  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('error', 'กรุณาเลือกไฟล์รูปภาพเท่านั้น');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const maxSize = 320;
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxSize) {
          h = Math.round((h * maxSize) / w);
          w = maxSize;
        } else if (h >= w && h > maxSize) {
          w = Math.round((w * maxSize) / h);
          h = maxSize;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);

        await saveAvatar(compressedDataUrl);
      };
      img.src = String(ev.target?.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const saveAvatar = async (avatarDataUrl: string | null) => {
    setUploadingAvatar(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section: 'avatar',
          avatar_url: avatarDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'อัปเดตรูปโปรไฟล์ไม่สำเร็จ');

      onUserUpdated(data.user);
      showToast('success', avatarDataUrl ? 'อัปเดตรูปโปรไฟล์เรียบร้อยแล้ว' : 'ลบรูปโปรไฟล์แล้ว');
    } catch (err: any) {
      showToast('error', err.message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    let payload: any = { section: activeSection };

    if (activeSection === 'name') {
      const combinedName = `${firstName.trim()} ${lastName.trim()}`.trim();
      if (!combinedName) {
        showToast('error', 'กรุณากรอกชื่อของคุณ');
        return;
      }
      payload.name = combinedName;
    } else if (activeSection === 'phone') {
      payload.phone = phone.trim();
    } else if (activeSection === 'email') {
      if (!email.trim()) {
        showToast('error', 'กรุณากรอกอีเมล');
        return;
      }
      payload.email = email.trim();
    } else if (activeSection === 'password') {
      if (!currentPassword || !newPassword || !confirmPassword) {
        showToast('error', 'กรุณากรอกรหัสผ่านให้ครบทุกช่อง');
        return;
      }
      if (newPassword !== confirmPassword) {
        showToast('error', 'รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
        return;
      }
      if (newPassword.length < 6) {
        showToast('error', 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
        return;
      }
      payload.currentPassword = currentPassword;
      payload.newPassword = newPassword;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');

      onUserUpdated(data.user);
      if (activeSection === 'password') {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
      showToast('success', data.message || 'บันทึกข้อมูลเรียบร้อยแล้ว');
    } catch (err: any) {
      showToast('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const getRoleDisplay = (role?: string) => {
    if (role === 'SUPER_ADMIN') return 'Super Admin (ผู้ดูแลสูงสุด)';
    if (role === 'ADMIN') return 'Admin (เจ้าหน้าที่)';
    return 'ผู้ใช้งาน';
  };

  const sectionTitleMap: Record<ProfileSection, string> = {
    name: 'Name',
    phone: 'Mobile Number',
    email: 'Email',
    password: 'Password',
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-md overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">
        {/* ฝั่งซ้าย: Account Setting Sidebar ตามเค้าโครงภาพอ้างอิง */}
        <div className="lg:col-span-5 bg-white border-b lg:border-b-0 lg:border-r border-slate-200/90 flex flex-col justify-between">
          <div>
            {/* หัวข้อ Account Setting */}
            <div className="pt-10 pb-4 text-center px-6">
              <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Account Setting
              </h2>
              <div className="w-9 h-1 bg-[#2b8ea8] mx-auto mt-3 rounded-full" />
            </div>

            {/* รูปโปรไฟล์วงกลม (ไม่บังคับใส่รูป) + ปุ่มกล้องมุมขวาล่าง */}
            <div className="flex flex-col items-center justify-center pt-3 pb-7">
              <div className="relative">
                <div className="w-32 h-32 rounded-full border-4 border-white shadow-[0_6px_24px_rgba(15,23,42,0.12)] overflow-hidden bg-gradient-to-tr from-slate-200 to-slate-100 flex items-center justify-center">
                  {user?.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user?.name || 'Profile'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-14 h-14 text-slate-400" />
                  )}
                </div>

                {/* ปุ่มไอคอนกล้องถ่ายรูป */}
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  title="เปลี่ยนรูปโปรไฟล์ (ไม่บังคับ)"
                  className="absolute bottom-1 right-1 w-9 h-9 rounded-full bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 shadow-md flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                >
                  <Camera className="w-4 h-4 fill-slate-800 text-white" />
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFileChange}
                  className="hidden"
                />
              </div>

              {user?.avatar_url && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => saveAvatar(null)}
                  className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>ลบรูปโปรไฟล์</span>
                </button>
              )}
            </div>

            {/* รายการเมนูตั้งค่าด้านซ้าย */}
            <div className="border-t border-slate-100 divide-y divide-slate-100 text-sm">
              {/* 1. Name */}
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setActiveSection('name');
                }}
                className={`w-full px-6 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  activeSection === 'name'
                    ? 'bg-[#eaf4f7]'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                <span className="font-bold text-slate-900">Name</span>
                <div className="flex items-center gap-1.5 text-slate-600 min-w-0">
                  <span className="truncate max-w-[180px] text-xs sm:text-sm font-medium">
                    {user?.name || '-'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-700 shrink-0" />
                </div>
              </button>

              {/* 2. Mobile Number */}
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setActiveSection('phone');
                }}
                className={`w-full px-6 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  activeSection === 'phone'
                    ? 'bg-[#eaf4f7]'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                <span className="font-bold text-slate-900">Mobile Number</span>
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="text-xs sm:text-sm font-medium">
                    {user?.phone || 'ยังไม่ได้ระบุ'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-700 shrink-0" />
                </div>
              </button>

              {/* 3. Email */}
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setActiveSection('email');
                }}
                className={`w-full px-6 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  activeSection === 'email'
                    ? 'bg-[#eaf4f7]'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                <span className="font-bold text-slate-900 shrink-0">Email</span>
                <div className="flex items-center gap-1.5 text-slate-600 min-w-0">
                  <span className="truncate max-w-[190px] text-xs sm:text-sm font-medium">
                    {user?.email || '-'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-700 shrink-0" />
                </div>
              </button>

              {/* 4. Password */}
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setActiveSection('password');
                }}
                className={`w-full px-6 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  activeSection === 'password'
                    ? 'bg-[#eaf4f7]'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                <span className="font-bold text-slate-900">Password</span>
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="text-xs sm:text-sm font-medium">เปลี่ยนรหัสผ่าน</span>
                  <ChevronRight className="w-4 h-4 text-slate-700 shrink-0" />
                </div>
              </button>

              {/* 6. Role (ข้อมูลระบบ แสดงผลอย่างเดียว) */}
              <div className="px-6 py-4 flex items-center justify-between gap-3 bg-white">
                <span className="font-bold text-slate-900">Role</span>
                <span className="text-xs sm:text-sm font-bold text-[#2b8ea8]">
                  {getRoleDisplay(user?.role)}
                </span>
              </div>

              {/* 7. Username / รหัสประจำตัว (ข้อมูลระบบ แสดงผลอย่างเดียวเหมือนแถวล่างสุดในภาพอ้างอิง) */}
              <div className="px-6 py-4 flex items-center justify-between gap-3 bg-white border-b border-slate-100">
                <span className="font-bold text-slate-900">Username</span>
                <span className="text-xs sm:text-sm font-medium text-slate-500 font-mono">
                  {user?.student_id || '-'}
                </span>
              </div>
            </div>
          </div>

          {/* ปุ่มออกจากระบบด้านล่างสุดฝั่งซ้าย */}
          <div className="py-6 text-center bg-white">
            <button
              type="button"
              onClick={onLogout}
              className="text-sm font-extrabold text-[#b91c1c] hover:text-red-700 transition-colors cursor-pointer"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>

        {/* ฝั่งขวา: พื้นที่แก้ไขข้อมูลตามหมวดที่เลือก */}
        <div className="lg:col-span-7 bg-[#f9fbfb] p-8 sm:p-12 flex flex-col items-center">
          {/* หัวข้อหมวดที่กำลังแก้ไข */}
          <div className="pt-2 text-center">
            <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {sectionTitleMap[activeSection]}
            </h3>
            <div className="w-9 h-1 bg-[#2b8ea8] mx-auto mt-3 rounded-full" />
          </div>

          <form onSubmit={handleSaveSection} className="w-full max-w-md mt-10 space-y-5">
            {feedback && (
              <div
                className={`p-3.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-2.5 animate-in fade-in ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {/* หมวด Name */}
            {activeSection === 'name' && (
              <>
                <div>
                  <label className="block text-sm font-bold text-slate-500 mb-1.5">
                    Name (ชื่อ)
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="กรอกชื่อจริง"
                    className="w-full px-4 py-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2b8ea8] transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-500 mb-1.5">
                    Surname (นามสกุล)
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="กรอกนามสกุล"
                    className="w-full px-4 py-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2b8ea8] transition-all"
                  />
                </div>
              </>
            )}

            {/* หมวด Mobile Number */}
            {activeSection === 'phone' && (
              <div>
                <label className="block text-sm font-bold text-slate-500 mb-1.5">
                  Mobile Number (เบอร์โทรศัพท์)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="เช่น 0812345678"
                  className="w-full px-4 py-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2b8ea8] transition-all"
                />
              </div>
            )}

            {/* หมวด Email */}
            {activeSection === 'email' && (
              <div>
                <label className="block text-sm font-bold text-slate-500 mb-1.5">
                  Email (อีเมลติดต่อ)
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@rmutt.ac.th"
                  className="w-full px-4 py-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2b8ea8] transition-all"
                />
              </div>
            )}

            {/* หมวด Password */}
            {activeSection === 'password' && (
              <>
                <div>
                  <label className="block text-sm font-bold text-slate-500 mb-1.5">
                    รหัสผ่านปัจจุบัน
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPw ? 'text' : 'password'}
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="กรุณากรอกรหัสผ่านปัจจุบัน"
                      className="w-full px-4 pr-10 py-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2b8ea8] [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw(!showCurrentPw)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-500 mb-1.5">
                    รหัสผ่านใหม่
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="อย่างน้อย 6 ตัวอักษร"
                      className="w-full px-4 pr-10 py-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2b8ea8] [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw(!showNewPw)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-500 mb-1.5">
                    ยืนยันรหัสผ่านใหม่
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPw ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                      className="w-full px-4 pr-10 py-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2b8ea8] [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw(!showConfirmPw)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* ปุ่ม Save สีฟ้าอมเขียวตามภาพอ้างอิง */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 px-6 rounded-lg bg-[#3293a8] hover:bg-[#287c8f] disabled:opacity-50 text-white text-sm font-bold shadow-lg shadow-[#3293a8]/25 transition-all cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
