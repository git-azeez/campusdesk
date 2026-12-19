'use client';

/**
 * Toast helpers. Sonner gives us the rendering; these wrappers standardise the
 * copy and — critically — the undo pattern used after every destructive action.
 */
import { toast as sonnerToast } from 'sonner';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

export const toast = sonnerToast;

export function toastSuccess(message: string, description?: string) {
  return sonnerToast.success(message, { description, icon: <CheckCircle2 className="size-4 text-accent-600" /> });
}

export function toastError(message: string, description?: string) {
  return sonnerToast.error(message, { description, icon: <XCircle className="size-4 text-danger" /> });
}

export function toastInfo(message: string, description?: string) {
  return sonnerToast(message, { icon: <Info className="size-4 text-info" /> });
}

export function toastWarning(message: string, description?: string) {
  return sonnerToast.warning(message, { description, icon: <AlertTriangle className="size-4 text-warn" /> });
}

/**
 * Destructive action with undo. The caller passes the action already performed
 * and its inverse; we keep the toast on screen long enough to change their mind.
 *
 *   toastUndo('Ticket deleted', () => restoreTicket(id));
 */
export function toastUndo(message: string, onUndo: () => void | Promise<unknown>, description?: string) {
  return sonnerToast(message, {
    description,
    duration: 8000,
    icon: <Info className="size-4 text-brand-600" />,
    action: {
      label: 'Undo',
      onClick: () => {
        void Promise.resolve(onUndo()).catch(() => {
          sonnerToast.error('Could not undo that action', { description: 'The server rejected the restore request.' });
        });
      },
    },
  });
}
