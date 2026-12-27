import { Bell, Check, Trash2, X } from 'lucide-react';
import { formatRelativeTime, riskLabel, riskTextColor } from '../lib/format';
import type { AlertRecord } from '../types';

interface AlertsDrawerProps {
  open: boolean;
  alerts: AlertRecord[];
  notificationsEnabled: boolean;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDelete: (id: string) => void;
  onRequestBrowserNotifications: () => void;
}

export function AlertsDrawer({
  open,
  alerts,
  notificationsEnabled,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onRequestBrowserNotifications,
}: AlertsDrawerProps) {
  if (!open) return null;

  const unreadCount = alerts.filter((a) => !a.read).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label="Instant Safety Alerts"
        className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Safety Alerts</h2>
            <p className="text-xs text-slate-500">
              {unreadCount > 0 ? `${unreadCount} unread notification(s)` : 'All notifications read'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="min-h-[40px] rounded-lg px-3 text-xs font-medium text-[#0B3D91] hover:bg-[#EBF1FA] whitespace-nowrap"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              aria-label="Close alerts"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {!notificationsEnabled && (
          <div className="border-b border-slate-200 bg-[#F6F8FA] px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-700">
              <Bell className="h-4 w-4 shrink-0 text-[#0B3D91]" />
              <span>Enable instant browser alerts for high-risk detections.</span>
            </div>
            <button
              type="button"
              onClick={onRequestBrowserNotifications}
              className="min-h-[36px] shrink-0 rounded-lg bg-[#0B3D91] px-3 text-xs font-semibold text-white hover:bg-[#082F70] whitespace-nowrap"
            >
              Enable
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-8 py-16 text-center">
              <Bell className="h-9 w-9 text-slate-300" />
              <p className="mt-3 font-display text-sm font-semibold text-slate-800">No alerts yet</p>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                High-risk detections, SOS triggers, and account security notices will appear here immediately.
              </p>
            </div>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className={`px-5 py-4 transition-colors ${alert.read ? 'bg-white' : 'bg-[#F6F9FE]'}`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <span className={`font-semibold ${riskTextColor(alert.severity)}`}>
                      {riskLabel(alert.severity)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatRelativeTime(alert.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {!alert.read && (
                      <button
                        type="button"
                        aria-label="Mark alert as read"
                        onClick={() => onMarkRead(alert.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Delete alert"
                      onClick={() => onDelete(alert.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-1 font-display text-sm font-semibold text-slate-900">{alert.title}</p>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{alert.message}</p>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
