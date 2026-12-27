import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Circle,
  PhoneCall,
  ScanSearch,
  ShieldAlert,
  Siren,
  Users,
} from 'lucide-react';
import { channelLabel, formatRelativeTime, riskLabel, riskTextColor } from '../lib/format';
import type { AppTab, DashboardData, FamilyContact, ScanRecord, UserProfile } from '../types';

interface DashboardViewProps {
  user: UserProfile;
  dashboard: DashboardData | null;
  loading: boolean;
  primaryFamily: FamilyContact | null;
  onNavigate: (tab: AppTab) => void;
  onOpenScan: (scan: ScanRecord) => void;
  onQuickSos: (type: 'FAMILY' | 'CYBERCRIME' | 'POLICE') => void;
}

export function DashboardView({
  user,
  dashboard,
  loading,
  primaryFamily,
  onNavigate,
  onOpenScan,
  onQuickSos,
}: DashboardViewProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  if (loading && !dashboard) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-32 rounded-xl bg-white/15" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-white/15" />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-white/15" />
      </div>
    );
  }

  const stats = dashboard?.stats ?? {
    totalScans: 0,
    highRisk: 0,
    mediumRisk: 0,
    lowRisk: 0,
    unreadAlerts: 0,
    familyContacts: 0,
    unresolvedHigh: 0,
    protectionScore: 0,
    scenariosCompleted: 0,
  };

  const trend = dashboard?.trend ?? [];
  const checks = dashboard?.checks ?? [];
  const recentScans = dashboard?.recentScans ?? [];

  const maxDailyTotal = Math.max(2, ...trend.map((d) => d.high + d.medium + d.low));
  const midTick = Math.ceil(maxDailyTotal / 2);

  const highPctTotal = stats.totalScans > 0 ? Math.round((stats.highRisk / stats.totalScans) * 100) : 0;
  const medPctTotal = stats.totalScans > 0 ? Math.round((stats.mediumRisk / stats.totalScans) * 100) : 0;
  const lowPctTotal = stats.totalScans > 0 ? Math.max(0, 100 - highPctTotal - medPctTotal) : 0;

  const postureLabel =
    stats.unresolvedHigh > 0
      ? 'Action Required'
      : stats.protectionScore >= 80
        ? 'Protected'
        : stats.protectionScore >= 40
          ? 'Setup In Progress'
          : 'Attention Needed';

  const passedChecks = checks.filter((c) => c.passed).length;

  return (
    <div className="space-y-5">
      {/* Executive Protection Posture Banner */}
      <section className="widget-card p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5 min-w-0">
            {/* Precision SVG Protection Ring */}
            <div className="relative h-[74px] w-[74px] shrink-0">
              <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="40" cy="40" r="33" fill="none" stroke="#E2E8F0" strokeWidth="6" />
                <circle
                  cx="40"
                  cy="40"
                  r="33"
                  fill="none"
                  stroke={stats.unresolvedHigh > 0 ? '#B91C1C' : '#0B3D91'}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 33}
                  strokeDashoffset={2 * Math.PI * 33 * (1 - stats.protectionScore / 100)}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-[17px] font-semibold tabular-nums text-slate-900">
                  {stats.protectionScore}%
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-[11.5px] font-medium text-slate-500">
                <span className={stats.unresolvedHigh > 0 ? 'text-[#B91C1C] font-semibold' : 'text-[#0B3D91] font-semibold'}>
                  {postureLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {passedChecks}/{checks.length} controls active
                </span>
              </div>
              <h1 className="mt-0.5 font-display text-[22px] sm:text-[24px] font-bold tracking-tight text-slate-900 leading-tight">
                Welcome back, {user.name.split(' ')[0]}
              </h1>
              <p className="mt-1 text-[13px] text-slate-600 leading-relaxed max-w-xl">
                {stats.unresolvedHigh > 0
                  ? `${stats.unresolvedHigh} high-risk threat record(s) require immediate review before responding to callers.`
                  : 'Real-time threat monitoring, encrypted family protection, and rapid dispatch controls.'}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0 lg:pl-6 lg:border-l lg:border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="min-h-[42px] rounded-lg bg-[#0B3D91] px-4 text-[13px] font-semibold text-white hover:bg-[#082F70] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-sm"
            >
              <ScanSearch className="h-4 w-4" />
              Analyze Communication
            </button>
            <button
              type="button"
              onClick={() => onNavigate('drills')}
              className="min-h-[42px] rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-800 hover:bg-slate-50 transition-colors inline-flex items-center justify-center whitespace-nowrap"
            >
              Run Safety Drill
            </button>
          </div>
        </div>
      </section>

      {/* Executive 4-Column KPI Metric Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4" aria-label="Security metrics">
        <div className="widget-card p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-slate-500">Analyzed Scans</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 text-slate-600">
              <Activity className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[28px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">
              {stats.totalScans}
            </p>
            <p className="mt-2 text-[11.5px] text-slate-500">
              AES-256-GCM encrypted vault
            </p>
          </div>
        </div>

        <div className="widget-card p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-slate-500">High-Risk Flagged</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#FEF2F2] text-[#B91C1C]">
              <ShieldAlert className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[28px] font-semibold leading-none tracking-tight tabular-nums text-[#B91C1C]">
              {stats.highRisk}
            </p>
            <p className="mt-2 text-[11.5px] text-slate-500">
              <span className="font-mono tabular-nums font-medium text-slate-700">{stats.unresolvedHigh}</span> awaiting review
            </p>
          </div>
        </div>

        <div className="widget-card p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-slate-500">Unread Alerts</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#FFFBEB] text-[#B45309]">
              <BellRing className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[28px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">
              {stats.unreadAlerts}
            </p>
            <p className="mt-2 text-[11.5px] text-slate-500">
              Instant notifications queue
            </p>
          </div>
        </div>

        <div className="widget-card p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-slate-500">Family Guard</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#ECFDF5] text-[#047857]">
              <Users className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="font-mono text-[28px] font-semibold leading-none tracking-tight tabular-nums text-[#047857]">
              {stats.familyContacts}
              <span className="text-[15px] font-normal text-slate-400">/5</span>
            </p>
            <p className="mt-2 text-[11.5px] text-slate-500">
              Trusted emergency contacts
            </p>
          </div>
        </div>
      </section>

      {/* 3 Quick Emergency Dispatch Widgets */}
      <section aria-label="Quick emergency access">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-display text-[15px] font-semibold text-white tracking-tight">
            Emergency Response Channels
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('sos')}
            className="text-[12px] font-medium text-sky-300 hover:text-sky-200 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            Configure channels
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
          {/* Option 1: Family Contacts */}
          <div className="widget-card p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11.5px] font-medium text-slate-500">01. Family Contacts</p>
                <p className="mt-1 font-display text-[16px] font-bold text-slate-900 truncate">
                  {primaryFamily ? primaryFamily.name : 'Not configured'}
                </p>
                <p className="mt-0.5 font-mono text-[12px] tabular-nums text-slate-600 truncate">
                  {primaryFamily ? primaryFamily.phone : 'Add trusted contact'}
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EBF1FA] text-[#0B3D91]">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
              {primaryFamily ? (
                <>
                  <button
                    type="button"
                    onClick={() => onQuickSos('FAMILY')}
                    className="min-h-[38px] flex-1 rounded-lg bg-[#0B3D91] px-3 text-[12px] font-semibold text-white hover:bg-[#082F70] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    Call & Alert
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('sos')}
                    className="min-h-[38px] flex-1 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Manage
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('sos')}
                  className="min-h-[38px] w-full rounded-lg bg-[#0B3D91] px-3 text-[12px] font-semibold text-white hover:bg-[#082F70] whitespace-nowrap"
                >
                  Add Family Contact
                </button>
              )}
            </div>
          </div>

          {/* Option 2: Cyber Crime Helpline */}
          <div className="widget-card p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11.5px] font-medium text-slate-500">02. Cyber Crime Helpline</p>
                <p className="mt-1 font-mono text-[22px] font-bold leading-tight tabular-nums text-slate-900">
                  {user.cyberCrimeNumber || '1930'}
                </p>
                <p className="mt-0.5 text-[12px] text-slate-600">National fraud desk · 24/7</p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#B45309]">
                <ShieldAlert className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onQuickSos('CYBERCRIME')}
                className="min-h-[38px] flex-1 rounded-lg bg-[#B45309] px-3 text-[12px] font-semibold text-white hover:bg-[#92400E] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                Dial {user.cyberCrimeNumber || '1930'}
              </button>
              <button
                type="button"
                onClick={() => onQuickSos('CYBERCRIME')}
                className="min-h-[38px] flex-1 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                Log Report
              </button>
            </div>
          </div>

          {/* Option 3: Local Police Dispatch */}
          <div className="widget-card p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11.5px] font-medium text-slate-500">03. Local Police Dispatch</p>
                <p className="mt-1 font-mono text-[22px] font-bold leading-tight tabular-nums text-slate-900">
                  {user.localPoliceNumber || '112'}
                </p>
                <p className="mt-0.5 text-[12px] text-slate-600 truncate">
                  {user.localPoliceStation || 'Unified emergency response'}
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
                <Siren className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onQuickSos('POLICE')}
                className="min-h-[38px] flex-1 rounded-lg bg-[#B91C1C] px-3 text-[12px] font-semibold text-white hover:bg-[#991B1B] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                Call Police
              </button>
              <button
                type="button"
                onClick={() => onQuickSos('POLICE')}
                className="min-h-[38px] flex-1 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                SOS Alert
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Analytics Row: Institutional Threat Activity Chart + Safeguard Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:items-stretch">
        <section className="lg:col-span-7 widget-card p-5 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[15px] font-bold text-slate-900">
                7-Day Threat Activity
              </h2>
              <p className="text-[12px] text-slate-500">
                Daily volume of analyzed communications segmented by risk classification
              </p>
            </div>
            <div className="flex items-center gap-3.5 text-[11.5px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#B91C1C]" />
                High ({stats.highRisk})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#D97706]" />
                Med ({stats.mediumRisk})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#059669]" />
                Low ({stats.lowRisk})
              </span>
            </div>
          </div>

          {/* Horizontal Risk Distribution Ratio Bar */}
          {stats.totalScans > 0 && (
            <div className="mt-4">
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
                {highPctTotal > 0 && <div style={{ width: `${highPctTotal}%` }} className="bg-[#B91C1C]" />}
                {medPctTotal > 0 && <div style={{ width: `${medPctTotal}%` }} className="bg-[#D97706]" />}
                {lowPctTotal > 0 && <div style={{ width: `${lowPctTotal}%` }} className="bg-[#059669]" />}
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[10.5px] text-slate-500 tabular-nums">
                <span>High {highPctTotal}%</span>
                <span>Medium {medPctTotal}%</span>
                <span>Low {lowPctTotal}%</span>
              </div>
            </div>
          )}

          {/* Stacked Bar Chart with Gridlines */}
          <div className="mt-6 flex-1 flex flex-col justify-end">
            <div className="relative h-44 pl-7">
              {/* Y-axis horizontal dashed gridlines */}
              <div className="absolute inset-0 left-7 flex flex-col justify-between pointer-events-none pb-6">
                {[maxDailyTotal, midTick, 0].map((tick, idx) => (
                  <div key={idx} className="relative flex items-center">
                    <span className="absolute -left-7 w-5 text-right font-mono text-[10px] tabular-nums text-slate-400">
                      {tick}
                    </span>
                    <div className={`w-full ${idx === 2 ? 'border-b border-slate-200' : 'border-b border-dashed border-slate-200/80'}`} />
                  </div>
                ))}
              </div>

              <div className="relative z-10 grid grid-cols-7 gap-2 sm:gap-3 h-full items-end">
                {trend.map((day) => {
                  const total = day.high + day.medium + day.low;
                  const totalHeightPct = (total / maxDailyTotal) * 100;
                  const highPct = total > 0 ? (day.high / total) * 100 : 0;
                  const medPct = total > 0 ? (day.medium / total) * 100 : 0;
                  const lowPct = total > 0 ? (day.low / total) * 100 : 0;
                  const isHovered = hoveredDay === day.date;

                  return (
                    <button
                      key={day.date}
                      type="button"
                      onMouseEnter={() => setHoveredDay(day.date)}
                      onMouseLeave={() => setHoveredDay(null)}
                      onFocus={() => setHoveredDay(day.date)}
                      onBlur={() => setHoveredDay(null)}
                      className="relative flex flex-col items-center justify-end h-full pb-6 focus:outline-none group"
                      aria-label={`${day.label}: ${day.high} high, ${day.medium} medium, ${day.low} low risk scans`}
                    >
                      {isHovered && total > 0 && (
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-white shadow">
                          {day.high}H · {day.medium}M · {day.low}L
                        </div>
                      )}
                      {total > 0 && !isHovered && (
                        <span className="mb-1 font-mono text-[10px] tabular-nums text-slate-500">
                          {total}
                        </span>
                      )}
                      <div className="w-full max-w-[34px] h-[calc(100%-16px)] flex flex-col justify-end">
                        {total > 0 ? (
                          <div
                            style={{ height: `${Math.max(10, totalHeightPct)}%` }}
                            className="w-full rounded-t-md overflow-hidden flex flex-col shadow-xs"
                          >
                            {day.high > 0 && <div style={{ height: `${highPct}%` }} className="bg-[#B91C1C]" />}
                            {day.medium > 0 && <div style={{ height: `${medPct}%` }} className="bg-[#D97706]" />}
                            {day.low > 0 && <div style={{ height: `${lowPct}%` }} className="bg-[#059669]" />}
                          </div>
                        ) : (
                          <div className="h-[3px] w-full rounded-full bg-slate-200/80" />
                        )}
                      </div>
                      <span className="absolute bottom-0 font-mono text-[10.5px] text-slate-500 group-hover:text-slate-900">
                        {day.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 widget-card p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[15px] font-bold text-slate-900">
                Vulnerability Readiness
              </h2>
              <p className="text-[12px] text-slate-500">
                Live hardening checks across your account settings
              </p>
            </div>
            <span className="font-mono text-[12px] font-semibold tabular-nums text-[#0B3D91]">
              {passedChecks}/{checks.length}
            </span>
          </div>

          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              style={{ width: `${stats.protectionScore}%` }}
              className={`h-full transition-all duration-500 ${
                stats.unresolvedHigh > 0 ? 'bg-[#B91C1C]' : 'bg-[#0B3D91]'
              }`}
            />
          </div>

          <ul className="mt-4 divide-y divide-slate-100 flex-1">
            {checks.map((item) => (
              <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                <button
                  type="button"
                  onClick={() => onNavigate(item.actionTab)}
                  className="w-full flex items-center justify-between gap-3 text-left group"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {item.passed ? (
                      <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-[#047857]" />
                    ) : (
                      <Circle className="h-4 w-4 mt-0.5 shrink-0 text-slate-300 group-hover:text-[#0B3D91]" />
                    )}
                    <div className="min-w-0">
                      <p className={`text-[13px] font-medium leading-snug ${item.passed ? 'text-slate-700' : 'text-slate-900'}`}>
                        {item.label}
                      </p>
                      <p className="text-[11.5px] text-slate-500 truncate">{item.hint}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-[#0B3D91] transition-colors" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Institutional Tabular Recent Scans Ledger */}
      <section className="widget-card overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-3.5">
          <div>
            <h2 className="font-display text-[15px] font-bold text-slate-900">
              Recent Threat Assessments
            </h2>
            <p className="text-[11.5px] text-slate-500">Decrypted exclusively for your authenticated session</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            className="text-[12px] font-semibold text-[#0B3D91] hover:underline whitespace-nowrap"
          >
            View all records
          </button>
        </div>

        {recentScans.length === 0 ? (
          <div className="px-6 py-11 text-center">
            <ScanSearch className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2.5 font-display text-[14px] font-semibold text-slate-800">
              No communications scanned yet
            </p>
            <p className="mt-1 text-[12px] text-slate-500 max-w-sm mx-auto leading-relaxed">
              Submit a suspicious SMS, WhatsApp forward, email, or call transcript to generate a risk score and plain-language explanation.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="mt-4 min-h-[38px] rounded-lg bg-[#0B3D91] px-4 text-[12px] font-semibold text-white hover:bg-[#082F70] whitespace-nowrap"
            >
              Scan First Message
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 pl-5 pr-3">Classification</th>
                  <th className="hidden sm:table-cell py-2.5 px-3">Channel</th>
                  <th className="hidden md:table-cell py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Score</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {recentScans.map((scan) => (
                  <tr
                    key={scan.id}
                    onClick={() => onOpenScan(scan)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <p className="font-display font-semibold text-slate-900 truncate max-w-[240px]">
                        {scan.scamType}
                      </p>
                      <p className={`text-[11.5px] font-medium ${riskTextColor(scan.riskLevel)}`}>
                        {riskLabel(scan.riskLevel)}
                      </p>
                    </td>
                    <td className="hidden sm:table-cell py-3 px-3 text-[12px] text-slate-600 whitespace-nowrap">
                      {channelLabel(scan.channel)}
                    </td>
                    <td className="hidden md:table-cell py-3 px-3 text-[12px] text-slate-500 capitalize whitespace-nowrap">
                      {scan.status.toLowerCase()}
                    </td>
                    <td className={`py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${riskTextColor(scan.riskLevel)}`}>
                      {scan.riskScore}/100
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right font-mono text-[11.5px] tabular-nums text-slate-500 whitespace-nowrap">
                      {formatRelativeTime(scan.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
