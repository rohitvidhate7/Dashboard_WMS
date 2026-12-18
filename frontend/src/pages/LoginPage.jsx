import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
  XCircle
} from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login, registerRequest, completeApprovedLogin } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('signin'); // signin | register
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [requestedRole, setRequestedRole] = useState('operator');
  const [reason, setReason] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Pending approval state when non-admin tries to log in or requests access
  const [pendingInfo, setPendingInfo] = useState(() => {
    try {
      const saved = sessionStorage.getItem('aquamonitor_pending_login');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [approvalResult, setApprovalResult] = useState(null); // { status, message }

  useEffect(() => {
    if (pendingInfo) {
      sessionStorage.setItem('aquamonitor_pending_login', JSON.stringify(pendingInfo));
    } else {
      sessionStorage.removeItem('aquamonitor_pending_login');
    }
  }, [pendingInfo]);

  useEffect(() => {
    if (!pendingInfo?.requestId || !pendingInfo?.pollToken) return;

    let stopped = false;
    async function checkStatus() {
      if (stopped) return;
      try {
        const { data } = await api.get(
          `/auth/login-status/${pendingInfo.requestId}?pollToken=${encodeURIComponent(pendingInfo.pollToken)}`
        );
        if (stopped) return;

        if (data.status === 'APPROVED' && data.token) {
          stopped = true;
          sessionStorage.removeItem('aquamonitor_pending_login');
          completeApprovedLogin(data.token, data.user);
          setPendingInfo(null);
          setApprovalResult({ status: 'APPROVED', message: 'Approved by Admin! Entering dashboard...' });
          navigate('/', { replace: true });
        } else if (data.status === 'REJECTED') {
          stopped = true;
          sessionStorage.removeItem('aquamonitor_pending_login');
          setPendingInfo(null);
          setApprovalResult({
            status: 'REJECTED',
            message: data.rejectionReason || 'Access request was rejected by the Administrator.'
          });
        } else if (data.status === 'EXPIRED') {
          stopped = true;
          sessionStorage.removeItem('aquamonitor_pending_login');
          setPendingInfo(null);
          setApprovalResult({
            status: 'EXPIRED',
            message: data.message || 'Approval request expired or was superseded. Please sign in again.'
          });
        }
      } catch (err) {
        if (!stopped) {
          const msg = getApiErrorMessage(err);
          setError(msg);
          if (err?.response?.status === 404 || err?.response?.status === 409) {
            stopped = true;
            sessionStorage.removeItem('aquamonitor_pending_login');
            setPendingInfo(null);
          }
        }
      }
    }

    checkStatus();
    const timer = setInterval(checkStatus, 2500);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [pendingInfo, completeApprovedLogin, navigate]);

  async function handleSignIn(e) {
    e.preventDefault();
    setError('');
    setApprovalResult(null);
    setSubmitting(true);
    try {
      const result = await login(email, password);
      if (result.pending) {
        setPendingInfo(result);
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Authentication failed.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterRequest(e) {
    e.preventDefault();
    setError('');
    setApprovalResult(null);
    setSubmitting(true);
    try {
      const result = await registerRequest({
        name,
        email,
        password,
        requestedRole,
        reason
      });
      setPendingInfo(result);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not submit access request.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent relative overflow-hidden flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-hydro-grid opacity-80 pointer-events-none" />
      <div className="bg-aurora-pulse absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#06B6D4]/18 blur-[130px] pointer-events-none" />
      <div className="bg-aurora-pulse absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#2563EB]/20 blur-[140px] pointer-events-none" />
      <div className="w-full max-w-md glass-card rounded-2xl p-5 sm:p-8 shadow-2xl relative z-10">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-white p-0.5 flex items-center justify-center overflow-hidden shadow-[0_0_18px_rgba(6,182,212,0.45)] ring-2 ring-[#06B6D4]/50 shrink-0">
            <img src="/logo.jpg" alt="AquaMonitor Logo" className="w-full h-full object-contain rounded-full" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#E2E8F0]">AquaMonitor</h1>
            <p className="text-xs text-[#06B6D4]">Industrial Smart Water Management (Live Hardware)</p>
          </div>
        </div>

        {/* Waiting for Admin Approval State */}
        {pendingInfo ? (
          <div className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 flex items-center gap-2 text-xs text-[#FCA5A5]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <div className="p-4 rounded-xl bg-[#0B1220] border border-[#F59E0B]/40 space-y-2">
              <div className="flex items-center gap-2 text-[#FCD34D] text-sm font-semibold">
                <Clock className="w-5 h-5 animate-spin" />
                <span>Waiting for Administrator Approval</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{pendingInfo.message}</p>
              <div className="pt-2 border-t border-[#22344A] text-xs space-y-1 text-slate-400">
                <p>
                  User: <span className="text-[#E2E8F0] font-semibold">{pendingInfo.name || name}</span>
                </p>
                <p>
                  Email: <span className="text-[#06B6D4] font-mono">{pendingInfo.email || email}</span>
                </p>
                <p>
                  Request Type:{' '}
                  <span className="text-slate-200">
                    {pendingInfo.requestType === 'NEW_ACCOUNT' ? 'New Account Registration' : 'Login Session Approval'}
                  </span>
                </p>
                <p>
                  Requested Role: <span className="uppercase text-slate-200">{pendingInfo.requestedRole}</span>
                </p>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 text-center">
              This page checks automatically every 2.5 seconds. You will enter the dashboard as soon as the Admin approves your request.
            </p>

            <button
              type="button"
              onClick={() => {
                setPendingInfo(null);
                setError('');
              }}
              className="w-full py-2 rounded-lg bg-[#0B1220] border border-[#22344A] hover:border-[#2563EB] text-xs text-slate-300"
            >
              Cancel &amp; Return to Login
            </button>
          </div>
        ) : (
          <>
            {/* Mode Switch Tabs */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B1220] border border-[#22344A] mb-5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setApprovalResult(null);
                }}
                className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  mode === 'signin' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setApprovalResult(null);
                }}
                className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  mode === 'register' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" /> Request Access
              </button>
            </div>

            {approvalResult?.status === 'APPROVED' && (
              <div className="mb-4 p-3 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/40 flex items-center gap-2 text-xs text-[#4ADE80]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{approvalResult.message}</span>
              </div>
            )}

            {(approvalResult?.status === 'REJECTED' || approvalResult?.status === 'EXPIRED') && (
              <div className="mb-4 p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 flex items-center gap-2 text-xs text-[#FCA5A5]">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>{approvalResult.message}</span>
              </div>
            )}

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 flex items-center gap-2 text-xs text-[#FCA5A5]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'signin' ? (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@aquamonitor.local"
                      className="w-full pl-10 pr-3 py-2.5 rounded-lg bg-[#0B1220] border border-[#22344A] text-sm text-[#E2E8F0] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-3 py-2.5 rounded-lg bg-[#0B1220] border border-[#22344A] text-sm text-[#E2E8F0] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-600 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                >
                  {submitting ? 'Verifying...' : 'Sign In to Dashboard'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterRequest} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full pl-10 pr-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A] text-sm text-[#E2E8F0] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="operator@plant.local"
                      className="w-full pl-10 pr-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A] text-sm text-[#E2E8F0] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Password (min 8 chars)</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A] text-sm text-[#E2E8F0] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Requested Role</label>
                    <select
                      value={requestedRole}
                      onChange={(e) => setRequestedRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A] text-xs text-[#E2E8F0]"
                    >
                      <option value="operator">Operator</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Reason / Shift</label>
                    <input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g., Shift B monitoring"
                      className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A] text-xs text-[#E2E8F0]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-[#06B6D4] hover:bg-cyan-600 disabled:opacity-60 text-[#0B1220] text-sm font-bold transition-colors"
                >
                  {submitting ? 'Sending to Admin...' : 'Send Login Request to Admin'}
                </button>
              </form>
            )}
          </>
        )}

        <p className="mt-6 text-[11px] text-slate-400 text-center">
          Non-admin login attempts and new access requests require Administrator approval.
        </p>
      </div>
    </div>
  );
}
