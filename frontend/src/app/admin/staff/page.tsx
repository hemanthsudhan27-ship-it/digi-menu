'use client';

import { useState, useEffect, useCallback } from 'react';
import { fetchStaff, createStaff, updateStaff, deleteStaff } from '@/lib/api';
import type { StoreStaff, StaffRole } from '@/types';
import {
  UserPlus,
  ChefHat,
  Utensils,
  Pencil,
  Trash2,
  X,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';

interface StaffFormState {
  name: string;
  email: string;
  password: string;
  role: StaffRole;
}

const emptyForm: StaffFormState = {
  name: '',
  email: '',
  password: '',
  role: 'kitchen',
};

const ROLE_INFO: Record<StaffRole, { label: string; desc: string; badgeClass: string }> = {
  kitchen: {
    label: 'Kitchen Staff',
    desc: 'Live Orders (New → Preparing → Ready) & Menu Stock Toggle (In/Out of Stock).',
    badgeClass: 'bg-amber-100 text-amber-800',
  },
  server: {
    label: 'Server / Waiter',
    desc: 'Take Orders + Live Orders (Ready → Served) & View Menu Availability.',
    badgeClass: 'bg-blue-100 text-blue-800',
  },
  staff: {
    label: 'General Staff',
    desc: 'Live Orders & Menu Stock Toggle (In/Out of Stock).',
    badgeClass: 'bg-gray-100 text-gray-700',
  },
};

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<StoreStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StoreStaff | null>(null);
  const [form, setForm] = useState<StaffFormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadStaff = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchStaff()
      .then((data) => {
        setStaff(data);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load staff');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    fetchStaff()
      .then((data) => {
        if (!active) return;
        setStaff(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load staff');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openAddModal = () => {
    setEditingMember(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEditModal = (member: StoreStaff) => {
    setEditingMember(member);
    setForm({
      name: member.name,
      email: member.email,
      password: '',
      role: member.role,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    if (!editingMember && !form.password) return;

    setSaving(true);
    try {
      if (editingMember) {
        const updated = await updateStaff(editingMember.id, {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          ...(form.password ? { password: form.password } : {}),
        });
        setStaff((prev) => prev.map((m) => (m.id === editingMember.id ? updated : m)));
      } else {
        const created = await createStaff({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
        });
        setStaff((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save staff member');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (member: StoreStaff) => {
    if (!confirm(`Remove "${member.name}" (${member.email}) from your store staff?`)) return;
    try {
      await deleteStaff(member.id);
      setStaff((prev) => prev.filter((m) => m.id !== member.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to remove staff member');
    }
  };

  const kitchenCount = staff.filter((s) => s.role === 'kitchen').length;
  const serverCount = staff.filter((s) => s.role === 'server').length;

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Staff Management</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Add Kitchen Staff &amp; Servers with role-restricted access and targeted order notifications.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-semibold px-4 py-2.5 rounded-lg transition-colors shadow-sm"
        >
          <UserPlus size={18} />
          Add Staff Member
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <button onClick={loadStaff} className="text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-lg">
            Retry
          </button>
        </div>
      )}

      {/* Role Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl shadow-sm p-5 border border-gray-100 flex items-center gap-4">
          <div className="bg-orange-100 text-orange-600 p-3 rounded-xl">
            <Users size={22} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold uppercase">Total Store Staff</p>
            <p className="text-2xl font-bold text-gray-800">{staff.length}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-5 border border-gray-100 flex items-center gap-4">
          <div className="bg-amber-100 text-amber-700 p-3 rounded-xl">
            <ChefHat size={22} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold uppercase">Kitchen Staff</p>
            <p className="text-2xl font-bold text-gray-800">{kitchenCount}</p>
            <p className="text-[11px] text-gray-400">Live Orders (Preparing → Ready)</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-5 border border-gray-100 flex items-center gap-4">
          <div className="bg-blue-100 text-blue-700 p-3 rounded-xl">
            <Utensils size={22} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold uppercase">Servers / Waiters</p>
            <p className="text-2xl font-bold text-gray-800">{serverCount}</p>
            <p className="text-[11px] text-gray-400">Take Orders + Ready Alerts</p>
          </div>
        </div>
      </div>

      {/* Staff List Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-semibold text-gray-800 text-sm flex items-center gap-2">
            <ShieldCheck size={16} className="text-orange-500 flex-shrink-0" />
            Assigned Store Staff Accounts
          </h3>
          <span className="text-xs text-gray-400">Sign in at /admin/login</span>
        </div>

        {loading ? (
          <div className="text-center py-14 text-gray-400 flex flex-col items-center">
            <Loader2 size={28} className="animate-spin text-orange-500 mb-2" />
            <p className="text-sm">Loading staff members...</p>
          </div>
        ) : staff.length === 0 ? (
          <div className="text-center py-14 text-gray-400 px-4">
            <p className="text-base font-semibold text-gray-600">No staff added yet</p>
            <p className="text-xs mt-1">Click &quot;Add Staff Member&quot; to create Kitchen Staff or Server logins.</p>
          </div>
        ) : (
          <>
            {/* Mobile Staff Cards (< md) */}
            <div className="md:hidden divide-y divide-gray-100">
              {staff.map((member) => {
                const info = ROLE_INFO[member.role] || ROLE_INFO.staff;
                return (
                  <div key={member.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-gray-900 truncate">{member.name}</p>
                        <p className="font-mono text-xs text-gray-500 truncate">{member.email}</p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex-shrink-0 ${info.badgeClass}`}>
                        {info.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">{info.desc}</p>
                    <div className="flex items-center gap-4 pt-1">
                      <button
                        onClick={() => openEditModal(member)}
                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium py-1"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        onClick={() => handleDelete(member)}
                        className="inline-flex items-center gap-1 text-xs text-red-500 hover:text-red-700 font-medium py-1"
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tablet & Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-400 text-xs bg-gray-50 border-b border-gray-100">
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Email</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Access &amp; Notifications</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {staff.map((member) => {
                  const info = ROLE_INFO[member.role] || ROLE_INFO.staff;
                  return (
                    <tr key={member.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3.5 font-semibold text-gray-800">{member.name}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-gray-600">{member.email}</td>
                      <td className="px-5 py-3.5">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${info.badgeClass}`}>
                          {info.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-gray-500 max-w-xs">{info.desc}</td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-3">
                          <button
                            onClick={() => openEditModal(member)}
                            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
                          >
                            <Pencil size={13} /> Edit
                          </button>
                          <button
                            onClick={() => handleDelete(member)}
                            className="inline-flex items-center gap-1 text-xs text-red-500 hover:text-red-700 font-medium"
                          >
                            <Trash2 size={13} /> Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Staff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setModalOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-800">
                {editingMember ? 'Edit Staff Member' : 'Add New Staff Member'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Chef Arjun"
                  className="w-full px-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="arjun@cafe.com"
                  className="w-full px-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  {editingMember ? 'New Password (leave blank to keep current)' : 'Password *'}
                </label>
                <input
                  type="password"
                  required={!editingMember}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Staff Role *</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })}
                  className="w-full px-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
                >
                  <option value="kitchen">Kitchen Staff (kitchen)</option>
                  <option value="server">Server / Waiter (server)</option>
                </select>
                <p className="text-[11px] text-orange-700 bg-orange-50 border border-orange-100 rounded-lg p-2.5 mt-2">
                  {ROLE_INFO[form.role]?.desc}
                </p>
              </div>

              <div className="flex gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-60 rounded-lg flex items-center justify-center gap-1.5"
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {editingMember ? 'Save Changes' : 'Create Staff Login'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
