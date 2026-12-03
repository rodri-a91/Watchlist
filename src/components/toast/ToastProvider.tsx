import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ToastContext, type ToastAction, type ToastOptions } from './toast-context';

interface ToastState {
  id: number;             // cambia en cada aviso: si ya había uno visible, se sustituye y se reinicia el tiempo
  message: string;
  action?: ToastAction;
  duration: number;
}

// Aviso flotante temporal. Va en la capa superior (popover) para quedar por encima
// de los <dialog> abiertos. La clase .visible hace el fundido (ver .toast en styles.css).
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);

  const showToast = useCallback((message: string, { action, duration = 2500 }: ToastOptions = {}) => {
    setToast(prev => ({ id: (prev?.id ?? 0) + 1, message, action, duration }));
  }, []);

  const hideToast = useCallback(() => {
    const t = ref.current;
    if (!t) return;
    clearTimeout(timer.current);
    t.classList.remove('visible');
    // Se quita de la capa superior cuando termina el fundido
    timer.current = window.setTimeout(() => t.hidePopover?.(), 250);
  }, []);

  // useLayoutEffect: se ejecuta con el texto nuevo ya en el DOM y antes de pintar
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t || !toast) return;
    clearTimeout(timer.current);
    if (t.showPopover && !t.matches(':popover-open')) {
      t.showPopover();
      void t.offsetWidth;  // fuerza un reflow para que el fundido de entrada se anime
    }
    t.classList.add('visible');
    timer.current = window.setTimeout(hideToast, toast.duration);
  }, [toast, hideToast]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div ref={ref} className="toast" popover="manual" role="status">
        {toast && <span>{toast.message}</span>}
        {toast?.action && (
          <button type="button" className="toast-action"
                  onClick={() => { hideToast(); toast.action!.onClick(); }}>
            {toast.action.label}
          </button>
        )}
      </div>
    </ToastContext.Provider>
  );
}
