import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  GraduationCap,
  LayoutDashboard,
  PhoneCall,
  ScanSearch,
  ShieldCheck,
  Siren,
  UserCog,
  X,
} from 'lucide-react';
import { AccountView } from './components/AccountView';
import { AlertsDrawer } from './components/AlertsDrawer';
import { AuthScreen } from './components/AuthScreen';
import { DashboardView } from './components/DashboardView';
import { ScannerView } from './components/ScannerView';
import { SimulatorView } from './components/SimulatorView';
import { SosView } from './components/SosView';
import { ToastCenter } from './components/ToastCenter';
import { ApiError, apiRequest, setSessionToken } from './lib/api';
import { sanitizeDialHref } from './lib/format';
import type {
  AlertRecord,
  AppTab,
  CryptoStatus,
  DashboardData,
  FamilyContact,
  RiskLevel,
  ScanRecord,
  ToastItem,
  UserProfile,
} from './types';

const BACKDROP_URL = '/src/assets/images/scamshield_cyber_backdrop_1798352971560.jpg';

const NAV_ITEMS: Array<{ id: AppTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'home', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'scan', label: 'Scam Scanner', shortLabel: 'Scan', icon: ScanSearch },
  { id: 'sos', label: 'Emergency SOS', shortLabel: 'SOS', icon: Siren },
  { id: 'drills', label: 'Attack Simulator', shortLabel: 'Drills', icon: GraduationCap },
  { id: 'account', label: 'Account & Security', shortLabel: 'Account', icon: UserCog },
];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [security, setSecurity] = useState<CryptoStatus | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [selectedScan, setSelectedScan] = useState<ScanRecord | null>(null);
  const [contacts, setContacts] = useState<FamilyContact[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [bgFailed, setBgFailed] = useState(false);
  const [dispatchModal, setDispatchModal] = useState<{
    title: string;
    message: string;
    dialNumber: string;
  } | null>(null);
  const [copiedDispatch, setCopiedDispatch] = useState(false);

  const pushToast = useCallback(
    (
      title: string,
      message: string,
      severity: RiskLevel,
      action?: { label: string; onAction: () => void },
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        {
          id,
          title,
          message,
          severity,
          actionLabel: action?.label,
          onAction: action?.onAction,
        },
        ...prev.slice(0, 2),
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, severity === 'HIGH' ? 8000 : 5000);

      // Optional browser notification when permitted
      if (
        severity === 'HIGH' &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`ScamShield: ${title}`, { body: message });
        } catch {
          // Ignore notification restrictions inside sandboxed iframes
        }
      }
    },
    [],
  );

  const loadWorkspaceData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoadingDash(true);
    try {
      const [dashRes, scansRes, famRes, alertsRes] = await Promise.all([
        apiRequest<DashboardData>('/api/dashboard'),
        apiRequest<{ scans: ScanRecord[] }>('/api/scans'),
        apiRequest<{ contacts: FamilyContact[] }>('/api/family'),
        apiRequest<{ alerts: AlertRecord[] }>('/api/alerts'),
      ]);
      setDashboard(dashRes);
      setSecurity(dashRes.security);
      setScans(scansRes.scans);
      setContacts(famRes.contacts);
      setAlerts(alertsRes.alerts);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSessionToken(null);
        setUser(null);
        setSecurity(null);
        pushToast(
          'Session expired',
          'Please sign in again to reconnect to your encrypted backend vault.',
          'MEDIUM',
        );
      }
    } finally {
      if (showSpinner) setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    loadWorkspaceData(true);
    const interval = window.setInterval(() => {
      loadWorkspaceData(false);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [user, loadWorkspaceData]);

  function handleAuthenticated(profile: UserProfile, sec: CryptoStatus) {
    setUser(profile);
    setSecurity(sec);
    setActiveTab('home');
    pushToast(
      `Welcome, ${profile.name.split(' ')[0]}`,
      'Your encrypted ScamShield workspace is ready.',
      'LOW',
    );
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Still clear local memory session
    }
    setSessionToken(null);
    setUser(null);
    setSecurity(null);
    setDashboard(null);
    setScans([]);
    setSelectedScan(null);
    setContacts([]);
    setAlerts([]);
    setAlertsOpen(false);
    setToasts([]);
  }

  async function handleRequestBrowserNotifications() {
    if (!user) return;
    if (typeof Notification === 'undefined') {
      pushToast(
        'In-app alerts active',
        'Browser push notifications are unavailable here; instant in-app banners remain active.',
        'LOW',
      );
      return;
    }
    let granted = Notification.permission === 'granted';
    if (!granted && Notification.permission !== 'denied') {
      try {
        const result = await Notification.requestPermission();
        granted = result === 'granted';
      } catch {
        granted = false;
      }
    }
    try {
      const updated = await apiRequest<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: user.name,
          phone: user.phone,
          localPoliceStation: user.localPoliceStation,
          localPoliceNumber: user.localPoliceNumber || '112',
          cyberCrimeNumber: user.cyberCrimeNumber || '1930',
          notificationsEnabled: granted,
        }),
      });
      setUser(updated.user);
      loadWorkspaceData(false);
      pushToast(
        granted ? 'Instant alerts enabled' : 'Notification permission declined',
        granted
          ? 'High-risk threats will trigger immediate browser and in-app warnings.'
          : 'You will still receive instant in-app alert banners inside ScamShield.',
        granted ? 'LOW' : 'MEDIUM',
      );
    } catch {
      pushToast('Unable to update preference', 'Please try again in Account settings.', 'MEDIUM');
    }
  }

  async function handleQuickSos(type: 'FAMILY' | 'CYBERCRIME' | 'POLICE') {
    try {
      const data = await apiRequest<{ alert: AlertRecord; dialNumber: string }>('/api/sos/trigger', {
        method: 'POST',
        body: JSON.stringify({ type }),
      });
      setAlerts((prev) => [data.alert, ...prev]);
      loadWorkspaceData(false);
      setCopiedDispatch(false);
      setDispatchModal({
        title: data.alert.title,
        message: data.alert.message,
        dialNumber: data.dialNumber,
      });
      pushToast(data.alert.title, data.alert.message, 'HIGH', {
        label: 'Open SOS',
        onAction: () => setActiveTab('sos'),
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSessionToken(null);
        setUser(null);
        setSecurity(null);
      }
      pushToast(
        'Emergency action unavailable',
        err instanceof Error ? err.message : 'Please add a contact in Emergency SOS.',
        'MEDIUM',
        { label: 'Open SOS', onAction: () => setActiveTab('sos') },
      );
    }
  }

  async function handleMarkAlertRead(id: string) {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
    try {
      await apiRequest(`/api/alerts/${id}/read`, { method: 'PATCH' });
      loadWorkspaceData(false);
    } catch {
      // Ignore transient failure
    }
  }

  async function handleMarkAllRead() {
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
    try {
      await apiRequest('/api/alerts/read-all', { method: 'POST' });
      loadWorkspaceData(false);
    } catch {
      // Ignore transient failure
    }
  }

  async function handleDeleteAlert(id: string) {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    try {
      await apiRequest(`/api/alerts/${id}`, { method: 'DELETE' });
      loadWorkspaceData(false);
    } catch {
      // Ignore transient failure
    }
  }

  if (!user || !security) {
    return (
      <>
        <AuthScreen onAuthenticated={handleAuthenticated} />
        <ToastCenter toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
      </>
    );
  }

  const unreadAlerts = alerts.filter((a) => !a.read).length;
  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="relative min-h-screen scamshield-bg text-slate-900 flex">
      {/* Persistent scam-prevention radar & hexagonal shield mesh backdrop */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
        {!bgFailed && (
          <img
            src={BACKDROP_URL}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="h-full w-full object-cover object-center opacity-85"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#071324]/45 via-[#071324]/55 to-[#06101E]/80" />
      </div>

      {/* Desktop Left Sidebar */}
      <aside className="relative z-20 hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#071120]/90 backdrop-blur-md border-r border-white/10 text-white">
        <div className="px-5 h-14 flex items-center gap-2.5 border-b border-white/10">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D4ED8] text-white shrink-0 shadow-sm shadow-blue-950/60">
            <ShieldCheck className="h-[17px] w-[17px]" />
          </div>
          <span className="font-display text-[17px] font-bold tracking-tight text-white whitespace-nowrap">
            ScamShield
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[40px] rounded-lg px-3 text-[13.5px] font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-white/12 text-white font-semibold border border-white/10'
                    : 'text-slate-300 hover:bg-white/7 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-sky-300' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-white/10 space-y-3">
          <button
            type="button"
            onClick={() => setActiveTab('sos')}
            className="w-full min-h-[40px] rounded-lg bg-[#DC2626] px-3.5 text-[13px] font-semibold text-white hover:bg-[#B91C1C] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-sm shadow-red-950/40"
          >
            <Siren className="h-4 w-4" />
            Quick SOS Dispatch
          </button>
          <div className="flex items-center gap-2.5 px-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 border border-white/15 font-display text-xs font-bold text-white">
              {user.name
                .split(' ')
                .slice(0, 2)
                .map((p) => p[0])
                .join('')
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user.name}</p>
              <p className="font-mono text-[10px] text-slate-400 truncate">{user.role}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Compact sticky top bar (56px, clean 3-zone) */}
        <header className="sticky top-0 z-30 h-14 bg-[#071120]/84 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D4ED8] text-white lg:hidden shrink-0">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="font-display text-[15px] font-bold tracking-tight text-white truncate">
              <span className="lg:hidden">ScamShield</span>
              <span className="hidden lg:inline">{activeNav.label}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAlertsOpen(true)}
              aria-label={`Open alerts (${unreadAlerts} unread)`}
              className="relative flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 hover:text-white px-2.5 gap-1.5 border border-white/10"
            >
              <Bell className="h-4 w-4" />
              {unreadAlerts > 0 && (
                <span className="font-mono text-[11px] font-semibold tabular-nums text-rose-300">
                  {unreadAlerts}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sos')}
              className="hidden sm:inline-flex min-h-[38px] rounded-lg bg-[#DC2626] px-3.5 text-xs font-semibold text-white hover:bg-[#B91C1C] items-center gap-1.5 whitespace-nowrap"
            >
              <Siren className="h-3.5 w-3.5" />
              Emergency SOS
            </button>
          </div>
        </header>

        {/* Scrollable view body */}
        <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8 pb-24 lg:pb-10">
          {activeTab === 'home' && (
            <DashboardView
              user={user}
              dashboard={dashboard}
              loading={loadingDash}
              primaryFamily={contacts[0] ?? null}
              onNavigate={setActiveTab}
              onOpenScan={(scan) => {
                setSelectedScan(scan);
                setActiveTab('scan');
              }}
              onQuickSos={handleQuickSos}
            />
          )}

          {activeTab === 'scan' && (
            <ScannerView
              scans={scans}
              selectedScan={selectedScan}
              onSelectScan={setSelectedScan}
              onScanCreated={(scan, alert) => {
                setScans((prev) => [scan, ...prev]);
                if (alert) setAlerts((prev) => [alert, ...prev]);
                loadWorkspaceData(false);
                if (scan.riskLevel === 'HIGH') {
                  pushToast(
                    `High Risk: ${scan.scamType}`,
                    `Score ${scan.riskScore}/100. Do not share OTPs or transfer funds.`,
                    'HIGH',
                    { label: 'Open SOS', onAction: () => setActiveTab('sos') },
                  );
                } else if (scan.riskLevel === 'MEDIUM') {
                  pushToast(
                    `Caution: ${scan.scamType}`,
                    `Score ${scan.riskScore}/100. Verify independently before responding.`,
                    'MEDIUM',
                  );
                } else {
                  pushToast(
                    'Low Risk Communication',
                    `Score ${scan.riskScore}/100. No strong digital arrest indicators found.`,
                    'LOW',
                  );
                }
              }}
              onScanUpdated={(updated) => {
                setScans((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
                loadWorkspaceData(false);
              }}
              onScanDeleted={(id) => {
                setScans((prev) => prev.filter((s) => s.id !== id));
                loadWorkspaceData(false);
              }}
              onEscalateToSos={() => setActiveTab('sos')}
            />
          )}

          {activeTab === 'sos' && (
            <SosView
              user={user}
              contacts={contacts}
              onContactsChange={(next) => {
                setContacts(next);
                loadWorkspaceData(false);
              }}
              onUserChange={(nextUser) => {
                setUser(nextUser);
                loadWorkspaceData(false);
              }}
              onSosTriggered={(alert, dialNumber) => {
                setAlerts((prev) => [alert, ...prev]);
                loadWorkspaceData(false);
                setCopiedDispatch(false);
                setDispatchModal({
                  title: alert.title,
                  message: alert.message,
                  dialNumber,
                });
                pushToast(alert.title, alert.message, 'HIGH');
              }}
            />
          )}

          {activeTab === 'drills' && (
            <SimulatorView
              user={user}
              onScenarioCompleted={(updatedUser, title) => {
                setUser(updatedUser);
                loadWorkspaceData(false);
                pushToast('Drill completed', `Finished "${title}". Your protection score updated.`, 'LOW');
              }}
            />
          )}

          {activeTab === 'account' && (
            <AccountView
              user={user}
              security={security}
              onUserChange={(nextUser) => {
                setUser(nextUser);
                loadWorkspaceData(false);
              }}
              onLogout={handleLogout}
              onRequestBrowserNotifications={handleRequestBrowserNotifications}
            />
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Tab Bar (64px height, thumb zone) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#071120]/92 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const isSos = item.id === 'sos';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive
                  ? isSos
                    ? 'text-rose-400'
                    : 'text-sky-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              <span className="text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Slide-over Alerts Drawer */}
      <AlertsDrawer
        open={alertsOpen}
        alerts={alerts}
        notificationsEnabled={user.notificationsEnabled}
        onClose={() => setAlertsOpen(false)}
        onMarkRead={handleMarkAlertRead}
        onMarkAllRead={handleMarkAllRead}
        onDelete={handleDeleteAlert}
        onRequestBrowserNotifications={handleRequestBrowserNotifications}
      />

      {/* Instant Notification Toasts */}
      <ToastCenter
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      {/* Emergency Dispatch Confirmation Modal */}
      {dispatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setDispatchModal(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dispatch-modal-title"
            className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
                  <Siren className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#B91C1C]">Emergency Alert Logged</p>
                  <h2 id="dispatch-modal-title" className="font-display text-base font-bold text-slate-900">
                    {dispatchModal.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close dispatch confirmation"
                onClick={() => setDispatchModal(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-[13px] text-slate-600 leading-relaxed">
              {dispatchModal.message}
            </p>

            {dispatchModal.dialNumber && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Emergency Number</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {dispatchModal.dialNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(dispatchModal.dialNumber);
                      setCopiedDispatch(true);
                    } catch {
                      setCopiedDispatch(false);
                    }
                  }}
                  className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5"
                >
                  {copiedDispatch ? <Check className="h-3.5 w-3.5 text-[#047857]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedDispatch ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}

            <div className="mt-5 flex items-center gap-2.5">
              {dispatchModal.dialNumber && (
                <a
                  href={sanitizeDialHref(dispatchModal.dialNumber)}
                  className="min-h-[42px] flex-1 rounded-lg bg-[#B91C1C] px-4 text-xs font-semibold text-white hover:bg-[#991B1B] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <PhoneCall className="h-4 w-4" />
                  Call {dispatchModal.dialNumber}
                </a>
              )}
              <button
                type="button"
                onClick={() => setDispatchModal(null)}
                className="min-h-[42px] flex-1 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
