import { useState } from 'react';
import { Search, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import adminService from '../../services/adminService';
import Badge from '../Badge';
import Button from '../Button';
import EmptyState from '../EmptyState';
import LoadingSpinner from '../LoadingSpinner';
import Modal from '../Modal';

const ROLE_OPTIONS = [
  { value: 'student', label: 'Student' },
  { value: 'club_lead', label: 'Club Lead' },
  { value: 'faculty', label: 'Faculty' },
  { value: 'placement_officer', label: 'Placement Officer' },
  { value: 'super_admin', label: 'Super Admin' },
];

export default function UserManagementTab({
  currentUser,
  users = [],
  departments = [],
  loading = false,
  search = '',
  onSearchChange,
  roleFilter = '',
  onRoleFilterChange,
  onRefresh,
}) {
  const [busyId, setBusyId] = useState(null);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newUser, setNewUser] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'faculty',
    department_id: '',
    student_id_number: '',
  });

  const handleRoleChange = async (userId, nextRole) => {
    setBusyId(userId);
    setError('');
    setBanner('');
    try {
      await adminService.updateUserRole(userId, nextRole);
      setBanner(`Updated role to ${nextRole.replace(/_/g, ' ')}.`);
      await onRefresh?.();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to update role');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (u) => {
    setBusyId(u.id);
    setError('');
    setBanner('');
    try {
      await adminService.updateUser(u.id, { is_active: u.is_active === 1 ? 0 : 1 });
      setBanner(`${u.full_name} marked as ${u.is_active === 1 ? 'inactive' : 'active'}.`);
      await onRefresh?.();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to update status');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete account "${u.email}"?`)) return;
    setBusyId(u.id);
    setError('');
    try {
      await adminService.deleteUser(u.id);
      setBanner(`Deleted ${u.email}.`);
      await onRefresh?.();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to delete user');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      await adminService.createUser({
        ...newUser,
        department_id: newUser.department_id || null,
        student_id_number: newUser.student_id_number.trim() || null,
      });
      setBanner(`Created ${newUser.role} account for ${newUser.email}.`);
      setCreateOpen(false);
      setNewUser({
        full_name: '',
        email: '',
        password: '',
        role: 'faculty',
        department_id: '',
        student_id_number: '',
      });
      await onRefresh?.();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to create user');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      {banner && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {banner}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search user name, email, or USN..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => onRoleFilterChange?.(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Roles</option>
            {ROLE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>

          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Add User
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <LoadingSpinner label="Loading user directory..." />
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Users Found"
          description="Adjust your search or role filter."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 font-bold text-slate-900">
                          <span>{u.full_name}</span>
                          {isSelf && <Badge variant="primary">You</Badge>}
                        </div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {u.department_code || 'Campus-wide'}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          disabled={isSelf || busyId === u.id}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-500"
                          title={isSelf ? 'Cannot change your own super_admin role' : 'Change role'}
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={isSelf || busyId === u.id}
                          onClick={() => handleToggleActive(u)}
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold disabled:opacity-50 ${
                            u.is_active === 1
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {u.is_active === 1 ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isSelf ? (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => handleDeleteUser(u)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                            title="Delete user"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Protected
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Provision Campus Account"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</label>
              <input
                type="text"
                value={newUser.full_name}
                onChange={(e) => setNewUser((f) => ({ ...f, full_name: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email *</label>
              <input
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser((f) => ({ ...f, email: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Password *</label>
              <input
                type="password"
                minLength={8}
                value={newUser.password}
                onChange={(e) => setNewUser((f) => ({ ...f, password: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Role</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser((f) => ({ ...f, role: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Department</label>
              <select
                value={newUser.department_id}
                onChange={(e) => setNewUser((f) => ({ ...f, department_id: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Campus-wide</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">ID / USN</label>
              <input
                type="text"
                value={newUser.student_id_number}
                onChange={(e) => setNewUser((f) => ({ ...f, student_id_number: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? 'Creating...' : 'Create Account'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
