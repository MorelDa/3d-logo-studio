import type { ReactNode } from 'react';
import { AlertTriangle, Check, Info, X } from 'lucide-react';
import { useStudio, type ToastKind } from '../store/studioStore';

const ICONS: Record<ToastKind, ReactNode> = {
  info: <Info size={13} className="text-[#8fb8e8]" />,
  success: <Check size={13} className="text-success" />,
  warning: <AlertTriangle size={13} className="text-warning" />,
  error: <AlertTriangle size={13} className="text-danger" />,
};

const BORDER: Record<ToastKind, string> = {
  info: 'border-[#31445c]',
  success: 'border-[rgba(111,191,143,0.4)]',
  warning: 'border-[rgba(217,166,92,0.45)]',
  error: 'border-[rgba(226,104,95,0.5)]',
};

export function Toasts() {
  const toasts = useStudio((state) => state.toasts);
  const dismiss = useStudio((state) => state.dismissToast);
  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[340px] flex-col items-end gap-2">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast w-full ${BORDER[toast.kind]}`} role="status">
          <span className="mt-[1px] shrink-0">{ICONS[toast.kind]}</span>
          <span className="min-w-0 flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismiss(toast.id)}
            className="icon-btn !h-5 !w-5 shrink-0"
            aria-label="Cerrar aviso"
            title="Cerrar aviso"
          >
            <X size={11} />
          </button>
        </div>
      ))}
    </div>
  );
}
