import { AlertTriangle, X } from 'lucide-react';

interface AdminConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AdminConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = true,
  busy = false,
  onConfirm,
  onCancel,
}: AdminConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#080808]/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => !busy && onCancel()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md border border-[#111111]/20 bg-[#F2F0EB] p-7 text-[#111111]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#111111]/12 pb-4">
          <div className="flex items-center gap-2.5">
            {destructive && <AlertTriangle className="h-4 w-4 shrink-0 text-[#7A2E2A]" />}
            <h3 className="font-display text-2xl font-bold uppercase leading-none">
              {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="p-1 text-[#595651] transition-colors hover:text-[#111111] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#3B3935]">{description}</p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row-reverse">
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`h-10 flex-1 px-5 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors disabled:opacity-50 ${
              destructive
                ? 'bg-[#7A2E2A] text-[#F2F0EB] hover:bg-[#5E221F]'
                : 'bg-[#111111] text-[#F2F0EB] hover:bg-[#2A2A2A]'
            }`}
          >
            {busy ? 'Processing…' : confirmLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-10 flex-1 border border-[#111111]/25 px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#111111] transition-colors hover:bg-[#111111]/5 disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
