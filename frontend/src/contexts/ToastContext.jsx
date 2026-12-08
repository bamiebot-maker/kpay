import React, { createContext, useCallback, useContext, useReducer, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { createToastItem, toastQueueReducer } from '../utils/toastQueue';

const ToastContext = createContext(null);

const VARIANT_STYLES = {
  success: {
    border: 'border-[#B9F046]/40',
    icon: CheckCircle2,
    iconColor: 'text-[#B9F046]'
  },
  error: {
    border: 'border-red-500/40',
    icon: XCircle,
    iconColor: 'text-red-400'
  },
  warning: {
    border: 'border-amber-400/40',
    icon: AlertTriangle,
    iconColor: 'text-amber-400'
  },
  info: {
    border: 'border-white/15',
    icon: Info,
    iconColor: 'text-[#B9F046]'
  }
};

export function ToastProvider({ children }) {
  const [toasts, dispatch] = useReducer(toastQueueReducer, []);
  const [confirmState, setConfirmState] = useState(null);
  const confirmResolverRef = useRef(null);

  const dismissToast = useCallback((id) => {
    dispatch({ type: 'DISMISS', id });
  }, []);

  const showToast = useCallback((message, variant = 'info', durationMs) => {
    const item = createToastItem({ message, variant, durationMs });
    dispatch({ type: 'ADD', payload: item });
    setTimeout(() => {
      dispatch({ type: 'DISMISS', id: item.id });
    }, item.durationMs);
    return item.id;
  }, []);

  const confirm = useCallback((options) => {
    const config =
      typeof options === 'string'
        ? { title: 'Confirm Action', message: options }
        : {
            title: options?.title || 'Confirm Action',
            message: options?.message || '',
            confirmLabel: options?.confirmLabel || 'Confirm',
            cancelLabel: options?.cancelLabel || 'Cancel',
            tone: options?.tone || 'primary'
          };

    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState(config);
    });
  }, []);

  const resolveConfirm = useCallback((accepted) => {
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmState(null);
    if (resolver) resolver(accepted);
  }, []);

  const api = {
    showToast,
    dismissToast,
    success: (msg, ms) => showToast(msg, 'success', ms),
    error: (msg, ms) => showToast(msg, 'error', ms),
    warning: (msg, ms) => showToast(msg, 'warning', ms),
    info: (msg, ms) => showToast(msg, 'info', ms),
    confirm
  };

  return (
    <ToastContext.Provider value={api}>
      {children}

      {/* Floating Toast Stack */}
      <div
        className="fixed top-4 right-4 z-[60] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
        aria-live="polite"
        aria-atomic="true"
      >
        {toasts.map((t) => {
          const style = VARIANT_STYLES[t.variant] || VARIANT_STYLES.info;
          const Icon = style.icon;
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto p-3.5 rounded-2xl bg-[#141916] border ${style.border} shadow-2xl flex items-start gap-3 text-xs text-white`}
            >
              <Icon className={`w-4 h-4 flex-shrink-0 mt-0.5 ${style.iconColor}`} />
              <p className="flex-1 whitespace-pre-line leading-relaxed text-gray-100">{t.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="text-[#8E9893] hover:text-white p-0.5 flex-shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Non-Blocking Confirm Modal */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kpay-confirm-title"
          onClick={() => resolveConfirm(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#141916] border border-white/[0.1] p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 id="kpay-confirm-title" className="text-base font-black text-white">
                {confirmState.title}
              </h3>
              <p className="text-xs text-[#8E9893] mt-1.5 leading-relaxed">
                {confirmState.message}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                className="px-4 py-2 rounded-xl border border-white/[0.1] hover:border-white/[0.25] text-xs font-bold text-[#8E9893] hover:text-white transition-all"
              >
                {confirmState.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => resolveConfirm(true)}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                  confirmState.tone === 'danger'
                    ? 'bg-red-500 hover:bg-red-400 text-white'
                    : 'bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B]'
                }`}
              >
                {confirmState.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => null,
      dismissToast: () => {},
      success: () => null,
      error: () => null,
      warning: () => null,
      info: () => null,
      confirm: async () => true
    };
  }
  return ctx;
}
