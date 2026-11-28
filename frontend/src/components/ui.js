import React, { cloneElement, useCallback, useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon';
import { useToast } from '../context/ToastContext';
import { initials } from '../lib/format';

export function Page({ children, wide }) {
  return <div className={`mx-auto w-full animate-rise space-y-6 p-4 pb-16 sm:p-8 ${wide ? 'max-w-[1400px]' : 'max-w-6xl'}`}>{children}</div>;
}

export function PageHeader({ eyebrow, title, subtitle, children }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-[65ch] text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function SectionTitle({ title, children }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-bold text-ink-900">{title}</h2>
      {children}
    </div>
  );
}

const STAT_TONES = {
  brand: 'bg-brand-50 text-brand-700', green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700', red: 'bg-red-50 text-red-700',
};

export function Stat({ label, value, hint, icon, tone = 'brand' }) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-slate-500">{label}</p>
        {icon && <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${STAT_TONES[tone]}`}><Icon name={icon} /></span>}
      </div>
      <p className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900">{value ?? '—'}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

const TONES = {
  slate: 'border-slate-200 bg-slate-100 text-slate-700',
  brand: 'border-brand-200 bg-brand-50 text-brand-800',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  red: 'border-red-200 bg-red-50 text-red-700',
};
export const Badge = ({ tone = 'slate', children }) => <span className={`badge ${TONES[tone]}`}>{children}</span>;

const STATUS = {
  // teams
  ACTIVE: ['green', 'Active'], MENTOR_APPROVED: ['brand', 'Mentor approved'],
  // milestones (a team's PENDING is relabelled by TeamStatus below)
  PENDING: ['slate', 'To do'], SUBMITTED: ['brand', 'In review'], APPROVED: ['green', 'Approved'], REJECTED: ['amber', 'Changes requested'],
  // logbook
  SIGNED: ['green', 'Signed'], RETURNED: ['amber', 'Returned'],
};
export function StatusBadge({ status }) {
  const [tone, label] = STATUS[status] || ['slate', status];
  return <Badge tone={tone}>{label}</Badge>;
}
export function TeamStatus({ status }) {
  if (status === 'PENDING') return <Badge tone="amber">Awaiting mentor</Badge>;
  if (status === 'REJECTED') return <Badge tone="red">Rejected</Badge>;
  return <StatusBadge status={status} />;
}

export const ReviewBadge = ({ review }) => {
  if (!review) return <Badge tone="brand">Awaiting review</Badge>;
  if (review.approved === true) return <Badge tone="green">Approved</Badge>;
  if (review.approved === false) return <Badge tone="amber">Changes requested</Badge>;
  return <Badge>Commented</Badge>;
};

export const PriorityBadge = ({ priority }) => (
  <Badge tone={priority === 'HIGH' ? 'red' : priority === 'MEDIUM' ? 'amber' : 'slate'}>{priority[0] + priority.slice(1).toLowerCase()}</Badge>
);

export function Avatar({ name, className = 'h-9 w-9 text-xs' }) {
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-800 font-bold text-white ${className}`}>{initials(name)}</span>;
}

export function Empty({ icon = 'info', title, text, children }) {
  return (
    <div className="card grid-paper flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Icon name={icon} className="h-6 w-6" /></span>
      <p className="font-bold text-ink-900">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export const Skeleton = ({ className = 'h-24 w-full' }) => <div className={`skeleton ${className}`} aria-hidden="true" />;

// Renders loading and error states for a useData() result, then the content.
export function Loaded({ state, children, rows = 3 }) {
  if (state.loading) {
    return <div className="space-y-3" aria-busy="true">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} />)}</div>;
  }
  if (state.data === null) {
    return (
      <Empty icon="alert" title="This could not be loaded" text={state.error}>
        <button type="button" className="btn-primary" onClick={state.reload}>Try again</button>
      </Empty>
    );
  }
  return children(state.data);
}

// The native <dialog> element gives focus trapping, Escape to close and an inert background.
export function Modal({ title, onClose, children, size = 'max-w-md' }) {
  const ref = useRef(null);
  const headingId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} className={`sheet ${size}`} aria-labelledby={headingId}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === ref.current) onClose(); }}>
      <div className="max-h-[85vh] overflow-y-auto p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={headingId} className="text-lg font-bold text-ink-900">{title}</h2>
          <button type="button" className="btn-icon -mr-2 -mt-1" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

// Confirmation for actions that are hard to undo; can collect a reason.
export function Confirm({ title, message, confirmLabel, tone = 'btn-primary', reasonLabel, reasonRequired, onConfirm, onClose }) {
  const [reason, setReason] = useState('');
  const [busy, run] = useAction();
  const submit = async e => {
    e.preventDefault();
    if (await run(() => onConfirm(reason.trim()))) onClose();
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {message && <p className="text-sm text-slate-600">{message}</p>}
        {reasonLabel && (
          <Field label={reasonLabel}>
            <textarea className="input" rows={3} maxLength={500} required={reasonRequired} value={reason} onChange={e => setReason(e.target.value)} />
          </Field>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className={tone} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

// Runs an async action with a busy flag, showing any failure as a toast. Resolves to true on success.
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (action, success) => {
    setBusy(true);
    try {
      await action();
      if (success) toast(success, 'success');
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }, [toast]);
  return [busy, run];
}

export function Field({ label, hint, required, children, className = '' }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}{required && <span className="text-red-600" aria-hidden="true"> *</span>}</label>
      {cloneElement(children, { id, required: required || children.props.required, 'aria-describedby': hint ? `${id}-hint` : undefined })}
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
      {options.map(([key, text, count]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}
          className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition ${value === key ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
          {text}{count != null && <span className={`ml-1.5 text-xs ${value === key ? 'text-brand-100' : 'text-slate-400'}`}>{count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Ring({ value, size = 112, label, onDark }) {
  const radius = 44;
  const length = 2 * Math.PI * radius;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${value}% ${label}`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="9" className={onDark ? 'stroke-white/20' : 'stroke-brand-100'} />
        <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="9" strokeLinecap="round" strokeDasharray={length}
          strokeDashoffset={length - (length * value) / 100} className={`transition-all duration-700 ${onDark ? 'stroke-white' : 'stroke-brand-600'} ${value ? '' : 'opacity-0'}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold">{value}%</span>
        <span className={`text-[11px] font-semibold ${onDark ? 'text-blue-100' : 'text-slate-500'}`}>{label}</span>
      </div>
    </div>
  );
}

export function Bar({ value, max, label }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div role="img" aria-label={label || `${value} of ${max}`} className="h-2 w-full overflow-hidden rounded-full bg-brand-50">
      <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

// A freshly generated password is shown exactly once, with a way to keep it.
export function Credentials({ fields, filename }) {
  const toast = useToast();
  const text = fields.map(([k, v]) => `${k}: ${v}`).join('\n');
  const copy = () => navigator.clipboard.writeText(text).then(() => toast('Copied', 'success'), () => toast('Copy failed. Select the text instead.', 'warning'));
  const save = () => {
    const url = URL.createObjectURL(new Blob([`CapTrack sign-in details\n${text}\n`], { type: 'text/plain' }));
    Object.assign(document.createElement('a'), { href: url, download: filename }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="space-y-3">
      {fields.map(([k, v]) => (
        <div key={k} className="well px-4 py-3">
          <p className="text-xs font-semibold text-slate-500">{k}</p>
          <p className="select-all break-all font-mono text-lg font-bold tracking-wide text-ink-900">{v}</p>
        </div>
      ))}
      <p className="text-sm font-semibold text-red-700">Save these now. The password is not shown again.</p>
      <div className="flex gap-2">
        <button type="button" className="btn-secondary flex-1" onClick={copy}><Icon name="copy" />Copy</button>
        <button type="button" className="btn-secondary flex-1" onClick={save}><Icon name="download" />Download</button>
      </div>
    </div>
  );
}
