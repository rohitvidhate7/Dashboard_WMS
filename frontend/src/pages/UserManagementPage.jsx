import React, { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/common/StatusBadge';
import { formatIstDateTime } from '../utils/formatters';

export function UserManagementPage() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'operator' });
  const [notice, setNotice] = useState('');

  async function load() {
    const { data } = await api.get('/users');
    setUsers(data.users || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createUser(e) {
    e.preventDefault();
    setNotice('');
    try {
      await api.post('/users', form);
      setForm({ name: '', email: '', password: '', role: 'operator' });
      setNotice('User created successfully.');
      load();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

  async function toggleActive(u) {
    await api.patch(`/users/${u._id}`, { isActive: !u.isActive });
    load();
  }

  async function changeRole(u, role) {
    await api.patch(`/users/${u._id}`, { role });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">User Management &amp; RBAC</h2>
        <p className="text-xs text-slate-400">
          Manage Admin, Operator, and Viewer permissions (JWT + bcrypt secured)
        </p>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{notice}</div>}

      <form
        onSubmit={createUser}
        className="bg-[#172536] border border-[#22344A] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs"
      >
        <div>
          <label className="text-slate-400 block mb-1">Full Name</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
          />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">Email</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
          />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">Password (min 8 chars)</label>
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
          />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">Role</label>
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
          >
            <option value="admin">Admin</option>
            <option value="operator">Operator</option>
            <option value="viewer">Viewer</option>
          </select>
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-white font-semibold"
        >
          <UserPlus className="w-4 h-4" /> Create User
        </button>
      </form>

      <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-[#22344A]">
            <tr>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Email</th>
              <th className="py-2 pr-3">Role</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Last Login (IST)</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#22344A]/60">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="py-2.5 pr-3 font-semibold">{u.name}</td>
                <td className="py-2.5 pr-3">{u.email}</td>
                <td className="py-2.5 pr-3">
                  <select
                    value={u.role}
                    onChange={(e) => changeRole(u, e.target.value)}
                    className="px-2 py-1 rounded bg-[#0B1220] border border-[#22344A]"
                  >
                    <option value="admin">admin</option>
                    <option value="operator">operator</option>
                    <option value="viewer">viewer</option>
                  </select>
                </td>
                <td className="py-2.5 pr-3">
                  <StatusBadge state={u.isActive ? 'ONLINE' : 'OFFLINE'} label={u.isActive ? 'ACTIVE' : 'DISABLED'} />
                </td>
                <td className="py-2.5 pr-3 font-mono">
                  {u.lastLoginAt ? formatIstDateTime(u.lastLoginAt) : 'Never'}
                </td>
                <td className="py-2.5">
                  <button
                    onClick={() => toggleActive(u)}
                    className="px-2.5 py-1 rounded bg-[#0B1220] border border-[#22344A] hover:border-[#2563EB]"
                  >
                    {u.isActive ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
