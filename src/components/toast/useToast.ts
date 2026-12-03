import { useContext } from 'react';
import { ToastContext } from './toast-context';

export function useToast() {
  const showToast = useContext(ToastContext);
  if (!showToast) throw new Error('useToast tiene que usarse dentro de <ToastProvider>');
  return showToast;
}
