import { LogOut } from 'lucide-react';

export function ExitConfirmModal({
  open,
  onStay,
  onExit,
}: {
  open: boolean;
  onStay: () => void;
  onExit: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#061634]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-confirm-title"
    >
      <div className="surface-glass rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0A2351] text-white flex items-center justify-center shrink-0">
            <LogOut className="w-5 h-5 text-[#F96A1B]" />
          </div>
          <div>
            <h2 id="exit-confirm-title" className="text-base font-extrabold text-[#0A2351]">
              Quitter DR BALO MÉDECINE ?
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Confirmez-vous la sortie de la plateforme ?
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onStay}
            className="px-4 py-2 rounded-xl border border-slate-300 text-[#0A2351] hover:bg-white/80 text-sm font-semibold cursor-pointer"
          >
            Rester
          </button>
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer"
          >
            Quitter
          </button>
        </div>
      </div>
    </div>
  );
}
