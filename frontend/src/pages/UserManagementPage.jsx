import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert, UserCheck, UserPlus, XCircle } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useLiveData } from '../context/LiveDataContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime } from '../utils/formatters';

export function UserManagementPage() {
  const { pendingLoginRequests, refreshAll } = useLiveData();
  const [users, setUsers] = useState([]);
  const [allRequests, setAllRequests] = useState([]);
  const [roleChoices, setRoleChoices] = useState({});
  const [rejectReasons, setRejectReasons] = useState({});
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'operator' });
  const [notice, setNotice] = useState('');

  async function load() {
    const [usersRes, reqRes] = await Promise.all([api.get('/users'), api.get('/login-requests')]);
    setUsers(usersRes.data.users || []);
    setAllRequests(reqRes.data.requests || []);
  }

  const pendingIdsKey = pendingLoginRequests.map((r) => r._id).join(',');

  useEffect(() => {
    load();
  }, [pendingIdsKey]);

  async function approveRequest(reqItem) {
    setNotice('');
    try {
      const role = roleChoices[reqItem._id] || reqItem.requestedRole || 'viewer';
      await api.post(`/login-requests/${reqItem._id}/approve`, { role });
      setNotice(`Approved ${reqItem.name} (${reqItem.email}) as ${role}.`);
      await load();
      refreshAll();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

  async function rejectRequest(reqItem) {
    setNotice('');
    try {
      const rejectionReason = rejectReasons[reqItem._id] || 'Rejected by Administrator.';
      await api.post(`/login-requests/${reqItem._id}/reject`, {
        rejectionReason,
        blockAccount: reqItem.requestType === 'NEW_ACCOUNT'
      });
      setNotice(`Rejected login request for ${reqItem.email}.`);
      await load();
      refreshAll();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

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

  const pendingList = allRequests.filter((r) => r.status === 'PENDING');
  const historyList = allRequests.filter((r) => r.status !== 'PENDING');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">User Management &amp; Login Approvals</h2>
        <p className="text-xs text-slate-400">
          Review live user login attempts &amp; registration requests, approve or reject access, and manage RBAC roles
        </p>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{notice}</div>}

      {/* Pending Login & Access Approvals */}
      <div className="bg-[#172536] border border-[#F59E0B]/40 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#F59E0B]" />
            <h3 className="text-sm font-bold text-[#E2E8F0]">
              Pending Login &amp; Access Requests ({pendingList.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">Updates automatically in real time</span>
        </div>

        {pendingList.length === 0 ? (
          <EmptyDataState
            title="No pending login requests"
            description="When a user attempts to sign in or requests dashboard access, their details appear here for your approval."
          />
        ) : (
          <div className="space-y-3">
            {pendingList.map((reqItem) => (
              <div
                key={reqItem._id}
                className="p-4 rounded-xl bg-[#0B1220] border border-[#22344A] flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-[#E2E8F0]">{reqItem.name}</span>
                    <span className="font-mono text-[#06B6D4]">{reqItem.email}</span>
                    <StatusBadge
                      state="PENDING"
                      label={reqItem.requestType === 'NEW_ACCOUNT' ? 'NEW ACCOUNT' : 'LOGIN ATTEMPT'}
                      pulse
                    />
                  </div>
                  <p className="text-slate-400">
                    Requested Role: <strong className="uppercase text-slate-200">{reqItem.requestedRole}</strong> • IP:{' '}
                    <span className="font-mono">{reqItem.ipAddress || 'N/A'}</span> • Time:{' '}
                    {formatIstDateTime(reqItem.createdAt)}
                  </p>
                  {reqItem.reason && <p className="text-slate-300">Note: {reqItem.reason}</p>}
                  {reqItem.userAgent && (
                    <p className="text-[10px] text-slate-500 truncate max-w-full sm:max-w-2xl">Device: {reqItem.userAgent}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={roleChoices[reqItem._id] || reqItem.requestedRole}
                    onChange={(e) => setRoleChoices({ ...roleChoices, [reqItem._id]: e.target.value })}
                    className="px-2.5 py-2 rounded-lg bg-[#172536] border border-[#22344A]"
                  >
                    <option value="operator">Approve as Operator</option>
                    <option value="viewer">Approve as Viewer</option>
                  </select>
                  <button
                    onClick={() => approveRequest(reqItem)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] hover:bg-green-700 text-white font-semibold"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve
                  </button>
                  <input
                    placeholder="Reject reason (optional)"
                    value={rejectReasons[reqItem._id] || ''}
                    onChange={(e) => setRejectReasons({ ...rejectReasons, [reqItem._id]: e.target.value })}
                    className="px-2.5 py-2 rounded-lg bg-[#172536] border border-[#22344A] w-full sm:w-40"
                  />
                  <button
                    onClick={() => rejectRequest(reqItem)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#B91C1C] hover:bg-red-700 text-white font-semibold"
                  >
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Approved User Directly */}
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

      {/* Registered Users Table */}
      <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4 overflow-x-auto">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#06B6D4]" /> Registered Accounts
        </h3>
        <table className="w-full min-w-[680px] text-xs text-left">
          <thead className="text-slate-400 border-b border-[#22344A]">
            <tr>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Email</th>
              <th className="py-2 pr-3">Role</th>
              <th className="py-2 pr-3">Approval</th>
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
                  <StatusBadge
                    state={u.approvalStatus === 'APPROVED' ? 'ONLINE' : u.approvalStatus === 'REJECTED' ? 'REJECTED' : 'PENDING'}
                    label={u.approvalStatus || 'APPROVED'}
                  />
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

      {/* Approval History */}
      {historyList.length > 0 && (
        <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4 overflow-x-auto">
          <h3 className="text-sm font-semibold mb-3">Recent Login Approval Decisions</h3>
          <table className="w-full min-w-[680px] text-xs text-left">
            <thead className="text-slate-400 border-b border-[#22344A]">
              <tr>
                <th className="py-2 pr-3">Time (IST)</th>
                <th className="py-2 pr-3">User</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Decision</th>
                <th className="py-2">Reviewed By / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#22344A]/60">
              {historyList.slice(0, 20).map((r) => (
                <tr key={r._id}>
                  <td className="py-2 pr-3 font-mono">{formatIstDateTime(r.reviewedAt || r.createdAt)}</td>
                  <td className="py-2 pr-3">
                    {r.name} ({r.email})
                  </td>
                  <td className="py-2 pr-3">{r.requestType}</td>
                  <td className="py-2 pr-3">
                    <StatusBadge state={r.status === 'APPROVED' ? 'ONLINE' : r.status} label={r.status} />
                  </td>
                  <td className="py-2 text-slate-300">
                    {r.reviewedBy?.email || 'System'} {r.rejectionReason ? `• ${r.rejectionReason}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
