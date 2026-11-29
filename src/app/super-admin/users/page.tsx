'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  Users, ArrowLeft, CheckCircle2, AlertCircle, 
  Search, Shield, Trash2, Edit3, RotateCcw, Check, Eye, EyeOff
} from 'lucide-react';
import MenuPermissionModal from '@/components/MenuPermissionModal';

interface UserItem {
  id: number;
  student_id: string;
  name: string;
  email: string;
  phone: string;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  raw_password?: string;
  created_at: string;
}

export default function UsersManagementPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [isPermissionModalOpen, setIsPermissionModalOpen] = useState(false);

  // Form State
  const [form, setForm] = useState({
    id: 0,
    username: '',
    role: 'USER' as 'USER' | 'ADMIN' | 'SUPER_ADMIN',
    firstname: '',
    lastname: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const [isEditing, setIsEditing] = useState(false);
  const [showPasswordInForm, setShowPasswordInForm] = useState(false);

  // State to toggle show/hide password for each user row
  const [visiblePasswords, setVisiblePasswords] = useState<{ [key: number]: boolean }>({});

  const togglePasswordVisibility = (id: number) => {
    setVisiblePasswords((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Search & Filter State
  const [filterRole, setFilterRole] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const loadUsers = async () => {
    try {
      const res = await fetch('/api/users');
      if (res.status === 403 || res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      setUsers(data.users || []);
    } catch {
      setMessage({ text: 'ไม่สามารถโหลดข้อมูลผู้ใช้ได้', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (!data.user || data.user.role !== 'SUPER_ADMIN') {
          router.push('/login');
          return;
        }
        setCurrentUser(data.user);
        loadUsers();
      })
      .catch(() => router.push('/login'));
  }, [router]);

  // Handle Edit click from table row -> Populates existing password into form
  const handleEdit = (u: UserItem) => {
    const parts = u.name.split(' ');
    const firstname = parts[0] || '';
    const lastname = parts.slice(1).join(' ') || '';

    setForm({
      id: u.id,
      username: u.student_id,
      role: u.role,
      firstname,
      lastname,
      email: u.email,
      phone: u.phone || '',
      password: u.raw_password || '',
      confirmPassword: u.raw_password || '',
    });
    setIsEditing(true);
    setShowPasswordInForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Reset form
  const handleReset = () => {
    setForm({
      id: 0,
      username: '',
      role: 'USER',
      firstname: '',
      lastname: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    });
    setIsEditing(false);
    setShowPasswordInForm(false);
    setMessage(null);
  };

  // Save (Add or Update)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const fullName = `${form.firstname.trim()} ${form.lastname.trim()}`.trim();

    if (!form.username || !form.firstname || !form.email) {
      setMessage({ text: 'กรุณากรอก Username, ชื่อ และอีเมลให้ครบถ้วน', type: 'error' });
      return;
    }

    if (form.password !== form.confirmPassword) {
      setMessage({ text: 'รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง', type: 'error' });
      return;
    }

    try {
      if (isEditing) {
        // Update user
        const res = await fetch('/api/users', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: form.id,
            studentId: form.username,
            name: fullName,
            email: form.email,
            phone: form.phone,
            role: form.role,
            newPassword: form.password ? form.password.trim() : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setMessage({ 
          text: `แก้ไขข้อมูลผู้ใช้ "${fullName}" สำเร็จแล้ว`, 
          type: 'success' 
        });
      } else {
        // Add new user
        if (!form.password || form.password.length < 6) {
          setMessage({ text: 'กรุณากำหนดรหัสผ่านสำหรับผู้ใช้ใหม่ (อย่างน้อย 6 ตัวอักษร)', type: 'error' });
          return;
        }

        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentId: form.username,
            name: fullName,
            email: form.email,
            phone: form.phone,
            role: form.role,
            password: form.password,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setMessage({ text: `เพิ่มผู้ใช้ใหม่ "${fullName}" ลงในระบบสำเร็จ`, type: 'success' });
      }

      handleReset();
      loadUsers();
    } catch (err: any) {
      setMessage({ text: err.message, type: 'error' });
    }
  };

  // Delete User
  const handleDelete = async (u: UserItem) => {
    if (!confirm(`คุณต้องการลบผู้ใช้ "${u.name}" (${u.student_id}) ออกจากระบบจริงหรือไม่?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/users?id=${u.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage({ text: 'ลบผู้ใช้งานสำเร็จ', type: 'success' });
      if (form.id === u.id) handleReset();
      loadUsers();
    } catch (err: any) {
      setMessage({ text: err.message, type: 'error' });
    }
  };

  // Filtered users list
  const filteredUsers = users.filter((u) => {
    const matchRole = filterRole === 'ALL' || u.role === filterRole;
    const matchSearch =
      u.student_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase());
    return matchRole && matchSearch;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-700">
        กำลังโหลดข้อมูลผู้ใช้งาน...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f3f4f8] text-slate-800">
      {/* Top Header Bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/super-admin"
              className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
              title="กลับไปหน้าแผงควบคุม"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-2">
              <Users className="w-6 h-6 text-blue-600" />
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                จัดการสิทธิ์ผู้ใช้งาน
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsPermissionModalOpen(true)}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-4 h-4" />
              กำหนดสิทธิ์เข้าถึงหน้าจอเมนู
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {message && (
          <div
            className={`p-3.5 rounded-xl border flex items-center gap-2 text-sm shadow-sm ${
              message.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* 1. TOP FORM: Add / Edit User */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Row 1: Username, Role, Add/Save Button, Reset */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น 116510400xxx-x"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Role (สิทธิ์ผู้ใช้งาน) <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as any })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all cursor-pointer"
                >
                  <option value="USER">User (ผู้ใช้งานทั่วไป)</option>
                  <option value="ADMIN">Admin (เจ้าหน้าที่ดูแลห้อง FabLab)</option>
                  <option value="SUPER_ADMIN">Super Admin (อาจารย์ประจำห้องปฏิบัติการ)</option>
                </select>
              </div>

              <div className="md:col-span-3 flex gap-2">
                <button
                  type="submit"
                  className={`flex-1 py-2 px-4 rounded-lg font-semibold text-sm text-white shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    isEditing
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  {isEditing ? 'Save / บันทึกการแก้ไข' : 'Add / เพิ่มผู้ใช้'}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="py-2 px-3 border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-600 transition-colors flex items-center gap-1 cursor-pointer"
                  title="รีเซ็ตฟอร์ม"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>
            </div>

            {/* Row 2: Name, Lastname, E-mail, Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Name (ชื่อ) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น สมชาย"
                  value={form.firstname}
                  onChange={(e) => setForm({ ...form, firstname: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lastname (นามสกุล)
                </label>
                <input
                  type="text"
                  placeholder="เช่น ใจดี"
                  value={form.lastname}
                  onChange={(e) => setForm({ ...form, lastname: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  E-mail <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="name@mail.rmutt.ac.th"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone (เบอร์โทร)
                </label>
                <input
                  type="tel"
                  placeholder="08X-XXX-XXXX"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            {/* Row 3: Password และ Confirm Password (ยืนยันรหัสผ่าน) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span>
                    Password (รหัสผ่าน) <span className="text-red-500">*</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPasswordInForm(!showPasswordInForm)}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1 font-normal cursor-pointer"
                  >
                    {showPasswordInForm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showPasswordInForm ? 'ซ่อน' : 'แสดงรหัสผ่าน'}
                  </button>
                </label>
                <div className="relative">
                  <input
                    type={showPasswordInForm ? 'text' : 'password'}
                    required
                    placeholder="อย่างน้อย 6 ตัวอักษร"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm Password (ยืนยันรหัสผ่าน) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPasswordInForm ? 'text' : 'password'}
                    required
                    placeholder="พิมพ์รหัสผ่านเดิมอีกครั้ง"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                  />
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* 2. USER LIST TABLE CARD */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Header of Table */}
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50">
            <div>
              <h2 className="text-base font-bold text-slate-900">User List</h2>
              <p className="text-xs text-slate-500">
                พบผู้ใช้ทั้งหมด {filteredUsers.length} รายการ (จากทั้งหมด {users.length})
              </p>
            </div>

            <div className="flex items-center gap-3">
              {/* Search input */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="ค้นหาชื่อ, รหัส, อีเมล..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-44 sm:w-56"
                />
              </div>

              {/* Filter Role */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                  Filter Role:
                </span>
                <select
                  value={filterRole}
                  onChange={(e) => setFilterRole(e.target.value)}
                  className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">All (ทั้งหมด)</option>
                  <option value="USER">User (ผู้ใช้ทั่วไป)</option>
                  <option value="ADMIN">Admin (เจ้าหน้าที่)</option>
                  <option value="SUPER_ADMIN">Super Admin (อาจารย์)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto max-h-[550px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100/90 text-slate-700 font-bold sticky top-0 z-10 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Username</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Lastname</th>
                  <th className="px-5 py-3">E-mail</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Password / รหัสผ่าน</th>
                  <th className="px-5 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                      ไม่พบข้อมูลผู้ใช้งานที่ตรงตามเงื่อนไข
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const parts = u.name.split(' ');
                    const firstname = parts[0] || '';
                    const lastname = parts.slice(1).join(' ') || '';
                    const isVisible = visiblePasswords[u.id];

                    return (
                      <tr
                        key={u.id}
                        className={`hover:bg-blue-50/50 transition-colors ${
                          form.id === u.id ? 'bg-blue-50/80 font-medium' : ''
                        }`}
                      >
                        <td className="px-5 py-3 font-semibold text-slate-900">
                          {u.student_id}
                        </td>
                        <td className="px-5 py-3">{firstname}</td>
                        <td className="px-5 py-3">{lastname}</td>
                        <td className="px-5 py-3 text-blue-600">{u.email}</td>
                        <td className="px-5 py-3">{u.phone || '-'}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                              u.role === 'SUPER_ADMIN'
                                ? 'bg-purple-100 text-purple-700 border border-purple-200'
                                : u.role === 'ADMIN'
                                ? 'bg-blue-100 text-blue-700 border border-blue-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        {/* Password with Eye Icon */}
                        <td className="px-5 py-3">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200">
                            <span className="font-mono text-xs text-slate-700 tracking-wider">
                              {isVisible ? u.raw_password : '••••••••'}
                            </span>
                            <button
                              type="button"
                              onClick={() => togglePasswordVisibility(u.id)}
                              className="p-1 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                              title={isVisible ? 'ซ่อนรหัสผ่าน' : 'กดเพื่อดูรหัสผ่าน'}
                            >
                              {isVisible ? <EyeOff className="w-3.5 h-3.5 text-blue-600" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Edit Button */}
                            <button
                              onClick={() => handleEdit(u)}
                              className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-colors cursor-pointer"
                              title="คลิกเพื่อแก้ไขข้อมูลในฟอร์มด้านบน (พร้อมรหัสผ่านเดิม)"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {/* Delete Button */}
                            <button
                              onClick={() => handleDelete(u)}
                              disabled={currentUser?.id === u.id}
                              className="p-1.5 rounded-full hover:bg-red-50 text-red-500 hover:text-red-700 disabled:opacity-20 transition-colors cursor-pointer"
                              title={currentUser?.id === u.id ? 'ไม่สามารถลบตัวเองได้' : 'ลบผู้ใช้'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Menu Permission Modal */}
      <MenuPermissionModal
        isOpen={isPermissionModalOpen}
        onClose={() => setIsPermissionModalOpen(false)}
      />
    </div>
  );
}
