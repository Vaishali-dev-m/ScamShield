import React, { useEffect, useState } from 'react';
import { Bell, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { apiRequest, setSessionToken } from '../lib/api';
import { formatFullDateTime, formatRelativeTime } from '../lib/format';
import type { AdminOverview, AuditLogRecord, CryptoStatus, UserProfile } from '../types';

interface AccountViewProps {
  user: UserProfile;
  security: CryptoStatus;
  onUserChange: (user: UserProfile) => void;
  onLogout: () => void;
  onRequestBrowserNotifications: () => void;
}

export function AccountView({
  user,
  security,
  onUserChange,
  onLogout,
  onRequestBrowserNotifications,
}: AccountViewProps) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [policeStation, setPoliceStation] = useState(user.localPoliceStation);
  const [policeNo, setPoliceNo] = useState(user.localPoliceNumber || '112');
  const [cyberNo, setCyberNo] = useState(user.cyberCrimeNumber || '1930');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  // Audit logs & Admin RBAC overview
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [adminOverview, setAdminOverview] = useState<AdminOverview | null>(null);

  useEffect(() => {
    setName(user.name);
    setPhone(user.phone);
    setPoliceStation(user.localPoliceStation);
    setPoliceNo(user.localPoliceNumber || '112');
    setCyberNo(user.cyberCrimeNumber || '1930');
  }, [user]);

  useEffect(() => {
    let active = true;
    apiRequest<{ logs: AuditLogRecord[] }>('/api/audit')
      .then((res) => {
        if (active) setAuditLogs(res.logs);
      })
      .catch(() => undefined);

    if (user.role === 'ADMIN') {
      apiRequest<AdminOverview>('/api/admin/overview')
        .then((res) => {
          if (active) setAdminOverview(res);
        })
        .catch(() => undefined);
    }
    return () => {
      active = false;
    };
  }, [user.role]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg('');
    setProfileErr('');
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          localPoliceStation: policeStation.trim(),
          localPoliceNumber: policeNo.trim() || '112',
          cyberCrimeNumber: cyberNo.trim() || '1930',
          notificationsEnabled: user.notificationsEnabled,
        }),
      });
      onUserChange(res.user);
      setProfileMsg('Profile saved and sensitive fields re-encrypted.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setSavingPw(true);
    setPwMsg('');
    setPwErr('');
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setSessionToken(res.token);
      onUserChange(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg('Password updated with a fresh scrypt salt and your session token was rotated.');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Account & Security
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            {user.email} · {user.role === 'ADMIN' ? 'Administrator role' : 'Protected member role'}
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="min-h-[44px] rounded-xl border border-rose-400/35 bg-[#B91C1C]/90 px-4 text-sm font-semibold text-white hover:bg-[#991B1B] inline-flex items-center gap-2 whitespace-nowrap shadow-sm"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:items-start">
        {/* Profile Management */}
        <section className="lg:col-span-7 widget-card p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Profile & Emergency Numbers
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Phone numbers and police station details are encrypted at rest using AES-256-GCM.
          </p>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                />
              </div>
              <div>
                <label htmlFor="prof-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Personal Phone
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 font-mono text-sm focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-station" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nearest Local Police Station
              </label>
              <input
                id="prof-station"
                type="text"
                value={policeStation}
                onChange={(e) => setPoliceStation(e.target.value)}
                placeholder="e.g., Indiranagar Police Station"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-police-no" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Local Police Dispatch Number
                </label>
                <input
                  id="prof-police-no"
                  type="tel"
                  value={policeNo}
                  onChange={(e) => setPoliceNo(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 font-mono text-sm focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                />
              </div>
              <div>
                <label htmlFor="prof-cyber-no" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Cyber Crime Helpline
                </label>
                <input
                  id="prof-cyber-no"
                  type="tel"
                  value={cyberNo}
                  onChange={(e) => setCyberNo(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 font-mono text-sm focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                />
              </div>
            </div>

            {profileMsg && <p className="text-xs font-medium text-[#047857]">{profileMsg}</p>}
            {profileErr && <p className="text-xs font-medium text-[#B91C1C]" role="alert">{profileErr}</p>}

            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[44px] rounded-xl bg-[#0B3D91] px-5 text-sm font-semibold text-white hover:bg-[#082F70] disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        {/* Active Security & Encryption Status */}
        <section className="lg:col-span-5 widget-card p-5 sm:p-6 space-y-5">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#0B3D91]" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Active Protections
              </h2>
            </div>
            <dl className="mt-4 divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex justify-between gap-3">
                <dt className="text-slate-500">Password hashing</dt>
                <dd className="font-mono text-slate-900 text-right">{security.passwordHashing}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <dt className="text-slate-500">Vault encryption</dt>
                <dd className="font-mono text-slate-900 text-right">{security.dataEncryption}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <dt className="text-slate-500">Session tokens</dt>
                <dd className="font-mono text-slate-900 text-right">{security.tokenSigning}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <dt className="text-slate-500">Access role</dt>
                <dd className="font-mono font-semibold text-[#0B3D91]">{user.role}</dd>
              </div>
              {user.sessionExpiresAt && (
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-slate-500">Session expires</dt>
                  <dd className="font-mono text-slate-700 text-right">
                    {formatFullDateTime(user.sessionExpiresAt)}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="border-t border-slate-100 pt-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-slate-600 shrink-0" />
              <div className="text-xs">
                <p className="font-medium text-slate-900">Instant Browser Alerts</p>
                <p className="text-slate-500">
                  {user.notificationsEnabled ? 'Enabled for high-risk warnings' : 'Not yet enabled'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRequestBrowserNotifications}
              className="min-h-[38px] rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              {user.notificationsEnabled ? 'Enabled' : 'Enable'}
            </button>
          </div>

          {!security.persistentKeysConfigured && (
            <p className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-[11px] text-[#92400E] leading-relaxed">
              Ephemeral session keys are active for this runtime. Set <span className="font-mono">DATA_ENCRYPTION_KEY</span> and <span className="font-mono">JWT_SECRET</span> in Settings &gt; Secrets to keep encrypted data readable across server restarts.
            </p>
          )}
        </section>
      </div>

      {/* Password Rotation + RBAC Admin Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:items-start">
        <section className="lg:col-span-5 widget-card p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#0B3D91]" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Change Password
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Rotating your password immediately revokes the previous session token.
          </p>

          <form onSubmit={handlePasswordChange} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="pw-current" className="block text-xs font-medium text-slate-700 mb-1">
                Current Password
              </label>
              <input
                id="pw-current"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#0B3D91] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pw-new" className="block text-xs font-medium text-slate-700 mb-1">
                New Password
              </label>
              <input
                id="pw-new"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, letters & numbers"
                className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#0B3D91] focus:outline-none"
              />
            </div>
            {pwMsg && <p className="text-xs font-medium text-[#047857]">{pwMsg}</p>}
            {pwErr && <p className="text-xs font-medium text-[#B91C1C]" role="alert">{pwErr}</p>}
            <button
              type="submit"
              disabled={savingPw}
              className="w-full min-h-[42px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingPw ? 'Updating hash...' : 'Update Password'}
            </button>
          </form>
        </section>

        <section className="lg:col-span-7 widget-card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Account Activity Log
            </h2>
            <p className="text-xs text-slate-500">Recent authentication, scan, and emergency events</p>
          </div>
          <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {auditLogs.length === 0 ? (
              <li className="px-5 py-8 text-center text-xs text-slate-500">No activity recorded yet.</li>
            ) : (
              auditLogs.map((log) => (
                <li key={log.id} className="px-5 py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">{log.action}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{log.detail}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-400">
                    {formatRelativeTime(log.createdAt)}
                  </span>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>

      {/* Role-based access control: Admin-only aggregate metrics */}
      {user.role === 'ADMIN' && adminOverview && (
        <section className="widget-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Administrator Overview
              </h2>
              <p className="text-xs text-slate-500">
                Role-protected summary with zero personal message or contact exposure
              </p>
            </div>
            <span className="font-mono text-xs text-[#0B3D91]">RBAC: ADMIN</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#F6F8FA] p-3.5">
              <p className="text-xs text-slate-500">Registered Users</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                {adminOverview.totalUsers}
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F8FA] p-3.5">
              <p className="text-xs text-slate-500">Total Scans</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                {adminOverview.totalScans}
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F8FA] p-3.5">
              <p className="text-xs text-slate-500">High-Risk Detected</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#B91C1C]">
                {adminOverview.highRiskScans}
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F8FA] p-3.5">
              <p className="text-xs text-slate-500">SOS Alerts Logged</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                {adminOverview.sosAlertsTriggered}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
