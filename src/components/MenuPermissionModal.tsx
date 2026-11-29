'use client';

import React, { useEffect, useState } from 'react';
import { Shield, Check, X, AlertCircle, CheckCircle2 } from 'lucide-react';

interface MenuPermissionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MenuPermissionModal({ isOpen, onClose }: MenuPermissionModalProps) {
  const [permissions, setPermissions] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      fetch('/api/settings/permissions')
        .then((res) => res.json())
        .then((data) => {
          if (data.permissions) {
            setPermissions(data.permissions);
          }
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  const handleToggle = (menuKey: string, role: string) => {
    if (!permissions || !permissions[menuKey]) return;

    const currentRoles: string[] = permissions[menuKey].roles || [];
    let updatedRoles: string[];

    if (currentRoles.includes(role)) {
      // Remove role
      updatedRoles = currentRoles.filter((r) => r !== role);
    } else {
      // Add role
      updatedRoles = [...currentRoles, role];
    }

    setPermissions({
      ...permissions,
      [menuKey]: {
        ...permissions[menuKey],
        roles: updatedRoles,
      },
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch('/api/settings/permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setMessage({ text: 'บันทึกการกำหนดสิทธิ์เข้าถึงหน้าจอเมนูเรียบร้อยแล้ว', type: 'success' });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('permissionsUpdated'));
      }
      setTimeout(() => {
        setMessage(null);
        onClose();
        if (typeof window !== 'undefined') {
          window.location.reload();
        }
      }, 500);
    } catch (err: any) {
      setMessage({ text: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                กำหนดสิทธิ์เข้าถึงหน้าจอเมนู (RBAC Menu Matrix)
              </h3>
              <p className="text-xs text-slate-500">
                ติ๊กเลือกเพื่ออนุญาตว่า Role ใดสามารถมองเห็นและเข้าใช้งานหน้าจอเมนูนั้น ๆ ได้
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 max-h-[70vh] overflow-y-auto space-y-4">
          {message && (
            <div
              className={`p-3.5 rounded-xl border flex items-center gap-2 text-xs font-semibold ${
                message.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">กำลังโหลดรายการสิทธิ์เมนู...</div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">หน้าจอเมนูในระบบ</th>
                    <th className="px-4 py-3 text-center">User (ผู้ใช้ทั่วไป)</th>
                    <th className="px-4 py-3 text-center">Admin (เจ้าหน้าที่)</th>
                    <th className="px-4 py-3 text-center">Super Admin (อาจารย์)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {permissions && Object.keys(permissions).map((key) => {
                    const item = permissions[key];
                    const roles: string[] = item.roles || [];

                    return (
                      <tr key={key} className="hover:bg-blue-50/40 transition-colors">
                        <td className="px-5 py-3.5 font-medium text-slate-800">
                          {item.label}
                        </td>

                        {/* Checkbox for USER */}
                        <td className="px-4 py-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={roles.includes('USER')}
                            onChange={() => handleToggle(key, 'USER')}
                            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer accent-blue-600"
                          />
                        </td>

                        {/* Checkbox for ADMIN */}
                        <td className="px-4 py-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={roles.includes('ADMIN')}
                            onChange={() => handleToggle(key, 'ADMIN')}
                            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer accent-blue-600"
                          />
                        </td>

                        {/* Checkbox for SUPER_ADMIN */}
                        <td className="px-4 py-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={roles.includes('SUPER_ADMIN')}
                            onChange={() => handleToggle(key, 'SUPER_ADMIN')}
                            className="w-4 h-4 text-purple-600 rounded border-slate-300 focus:ring-purple-500 cursor-pointer accent-purple-600"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between">
          <p className="text-[11px] text-slate-400">
            * สิทธิ์จะมีผลทันทีหลังจากกดยืนยันการเปลี่ยนแปลง
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-600 text-xs font-semibold transition-all cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={saving || loading}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าสิทธิ์'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
