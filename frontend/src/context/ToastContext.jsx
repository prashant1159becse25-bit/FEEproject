import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    container: 'bg-white border-emerald-200 text-slate-900 shadow-emerald-500/10',
    iconWrap: 'bg-emerald-50 text-emerald-600',
    Icon: CheckCircle2
  },
  error: {
    container: 'bg-white border-rose-200 text-slate-900 shadow-rose-500/10',
    iconWrap: 'bg-rose-50 text-rose-600',
    Icon: AlertCircle
  },
  warning: {
    container: 'bg-white border-amber-200 text-slate-900 shadow-amber-500/10',
    iconWrap: 'bg-amber-50 text-amber-600',
    Icon: AlertTriangle
  },
  info: {
    container: 'bg-white border-blue-200 text-slate-900 shadow-blue-500/10',
    iconWrap: 'bg-blue-50 text-blue-600',
    Icon: Info
  }
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const nextIdRef = useRef(1);

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'info', duration = 4000) => {
      if (!message) return;
      const id = nextIdRef.current++;
      const normalizedType = TOAST_STYLES[type] ? type : 'info';

      setToasts((prev) => [...prev.slice(-3), { id, message: String(message), type: normalizedType }]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          dismissToast(id);
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const toastApi = useMemo(
    () => ({
      showToast,
      dismissToast,
      success: (msg, duration) => showToast(msg, 'success', duration),
      error: (msg, duration) => showToast(msg, 'error', duration),
      warning: (msg, duration) => showToast(msg, 'warning', duration),
      info: (msg, duration) => showToast(msg, 'info', duration)
    }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={toastApi}>
      {children}

      {/* Global Toast Viewport */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-20 right-4 z-[60] flex flex-col gap-2.5 w-[calc(100%-2rem)] max-w-sm pointer-events-none print:hidden"
      >
        {toasts.map((t) => {
          const style = TOAST_STYLES[t.type] || TOAST_STYLES.info;
          const Icon = style.Icon;
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border shadow-xl animate-slide-down ${style.container}`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${style.iconWrap}`}>
                <Icon className="w-4 h-4" />
              </div>
              <p className="flex-1 text-xs font-semibold leading-relaxed pt-0.5 text-slate-800">
                {t.message}
              </p>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
