import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import Icon from '../components/Icon';

const ToastContext = createContext(null);

const STYLES = {
  success: ['check', 'bg-emerald-100 text-emerald-700'],
  error: ['alert', 'bg-red-100 text-red-700'],
  warning: ['alert', 'bg-amber-100 text-amber-800'],
  info: ['info', 'bg-brand-100 text-brand-700'],
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const dismiss = useCallback(id => setToasts(list => list.filter(t => t.id !== id)), []);

  const toast = useCallback((message, type = 'info') => {
    const id = ++nextId.current;
    setToasts(list => [...list.slice(-3), { id, message, type }]);
    setTimeout(() => dismiss(id), type === 'error' ? 7000 : 4000);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(24rem,calc(100%-2rem))] flex-col gap-2">
        {toasts.map(t => {
          const [icon, tone] = STYLES[t.type] || STYLES.info;
          return (
            <div key={t.id} className="card pointer-events-auto flex animate-rise items-start gap-3 p-3 shadow-lift">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${tone}`}><Icon name={icon} /></span>
              <p className="flex-1 pt-1 text-sm font-medium text-slate-800">{t.message}</p>
              <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="btn-icon h-7 w-7"><Icon name="close" /></button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
