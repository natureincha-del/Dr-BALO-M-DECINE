import { AlertCircle, Award, CheckCircle2, Coins, Info, X } from 'lucide-react';

export type ToastKind = 'success' | 'error' | 'info' | 'coins' | 'badge';

export interface ToastItem {
  id: string;
  kind: ToastKind;
  title: string;
  message?: string;
}

const STYLE_MAP: Record<ToastKind, { wrap: string; icon: typeof CheckCircle2; iconColor: string }> = {
  success: {
    wrap: 'bg-[#F0FDF4] border-emerald-300 text-emerald-950',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  error: {
    wrap: 'bg-[#FEF2F2] border-red-300 text-red-950',
    icon: AlertCircle,
    iconColor: 'text-red-600',
  },
  info: {
    wrap: 'bg-[#EFF6FF] border-blue-300 text-[#0A2351]',
    icon: Info,
    iconColor: 'text-[#1557B0]',
  },
  coins: {
    wrap: 'bg-[#FFFBEB] border-amber-300 text-amber-950',
    icon: Coins,
    iconColor: 'text-amber-600',
  },
  badge: {
    wrap: 'bg-[#EEF2FF] border-indigo-300 text-[#0A2351]',
    icon: Award,
    iconColor: 'text-[#1D9BF0]',
  },
};

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-[80] flex flex-col gap-2.5 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const cfg = STYLE_MAP[t.kind];
        const Icon = cfg.icon;
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl border shadow-lg backdrop-blur-md transition-all duration-200 ${cfg.wrap}`}
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${cfg.iconColor}`} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold leading-snug">{t.title}</p>
              {t.message && <p className="text-xs opacity-85 mt-0.5 leading-relaxed">{t.message}</p>}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
              aria-label="Fermer la notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
