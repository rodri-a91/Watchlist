import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';

interface Props {
  className?: string;
  ariaLabel?: string;
  onClose: () => void;            // Esc, ×, Cancelar… cualquier cierre acaba aquí
  closeOnBackdrop?: boolean;      // un clic fuera del contenido cierra
  children: ReactNode;
}

// <dialog> nativo abierto como modal. Se abre al montarse: quien lo usa lo pinta
// solo cuando tiene que verse ({open && <Dialog …/>}) y lo quita en onClose.
export function Dialog({ className = 'dialog', ariaLabel, onClose, closeOnBackdrop, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    // Sin limpieza: al quitarlo del DOM, el navegador lo saca también de la capa superior
  }, []);

  // El fondo (::backdrop) cuenta como el propio <dialog>: el clic llega con target === dialog
  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (closeOnBackdrop && e.target === e.currentTarget) onClose();
  };

  return (
    <dialog ref={ref} className={className} aria-label={ariaLabel} onClose={onClose} onClick={onClick}>
      {children}
    </dialog>
  );
}
