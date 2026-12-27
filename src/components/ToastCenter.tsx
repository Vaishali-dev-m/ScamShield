import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import type { ToastItem } from '../types';

interface ToastCenterProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastCenter({ toasts, onDismiss }: ToastCenterProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isHigh = toast.severity === 'HIGH';
        const isMedium = toast.severity === 'MEDIUM';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto rounded-2xl border p-4 shadow-lg backdrop-blur-md transition-all ${
              isHigh
                ? 'bg-[#FEF2F2]/95 border-[#FECACA] text-[#7F1D1D]'
                : isMedium
                  ? 'bg-[#FFFBEB]/95 border-[#FDE68A] text-[#78350F]'
                  : 'bg-white/95 border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0">
                {isHigh ? (
                  <ShieldAlert className="h-5 w-5 text-[#B91C1C]" />
                ) : isMedium ? (
                  <AlertTriangle className="h-5 w-5 text-[#B45309]" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-[#047857]" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-semibold leading-snug">{toast.title}</p>
                <p className="mt-1 text-xs leading-relaxed opacity-90">{toast.message}</p>
                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      onDismiss(toast.id);
                    }}
                    className={`mt-2.5 min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isHigh
                        ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                        : 'bg-[#0B3D91] text-white hover:bg-[#082F70]'
                    }`}
                  >
                    {toast.actionLabel}
                  </button>
                )}
              </div>

              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => onDismiss(toast.id)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
