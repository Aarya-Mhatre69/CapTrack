import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useData from '../hooks/useData';
import { api } from '../lib/api';
import { timeAgo } from '../lib/format';
import Icon from './Icon';
import { Avatar, Field, Modal, useAction } from './ui';

const ROLE_LABEL = { STUDENT: 'Student team', MENTOR: 'Mentor', COORDINATOR: 'Coordinator' };

export const Logo = ({ light }) => (
  <span className="flex items-center gap-2.5">
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-lift"><Icon name="check" className="h-5 w-5" /></span>
    <span className={`text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink-900'}`}>CapTrack</span>
  </span>
);

function Notifications() {
  const state = useData('/notifications');
  const { reload } = state;
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const box = useRef(null);
  const unread = state.data?.unread || 0;

  useEffect(() => {
    const timer = setInterval(reload, 45000);
    return () => clearInterval(timer);
  }, [reload]);

  useEffect(() => {
    if (!open) return undefined;
    const close = e => { if (e.key === 'Escape' || (e.type === 'pointerdown' && !box.current.contains(e.target))) setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  const toggle = () => {
    if (!open) reload();
    else if (unread) api.post('/notifications/read').then(reload).catch(() => {});
    setOpen(!open);
  };
  const markAll = () => api.post('/notifications/read').then(reload).catch(() => {});
  const go = item => { setOpen(false); markAll(); if (item.link) navigate(item.link); };

  return (
    <div ref={box} className="relative">
      <button type="button" className="btn-icon relative border border-slate-200 bg-white" onClick={toggle} aria-expanded={open} aria-label={`Notifications, ${unread} unread`}>
        <Icon name="bell" />
        {unread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="card absolute right-0 top-11 z-40 w-[min(22rem,calc(100vw-2rem))] animate-rise overflow-hidden shadow-lift">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-bold text-ink-900">Notifications</p>
            {unread > 0 && <button type="button" className="link text-xs" onClick={markAll}>Mark all read</button>}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {!state.data?.items.length && <li className="px-4 py-10 text-center text-sm text-slate-500">{state.error || 'You are all caught up.'}</li>}
            {state.data?.items.map(n => (
              <li key={n.id}>
                <button type="button" onClick={() => go(n)} className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-brand-50 ${n.read ? '' : 'bg-brand-50/60'}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-slate-200' : 'bg-brand-600'}`} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">{n.title}</span>
                    {n.body && <span className="line-clamp-2 block text-xs text-slate-500">{n.body}</span>}
                    <span className="text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// Ctrl/⌘ + K: jump to any page without hunting through the menu.
function CommandPalette({ items, onClose }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const matches = useMemo(() => items.filter(i => i.label.toLowerCase().includes(query.trim().toLowerCase())), [items, query]);
  const go = item => { if (!item) return; onClose(); navigate(item.to); };
  const onKeyDown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, matches.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); go(matches[active]); }
  };
  return (
    <Modal title="Jump to" onClose={onClose} size="max-w-lg">
      <input autoFocus className="input" placeholder="Type a page name…" aria-label="Search pages" value={query}
        onChange={e => { setQuery(e.target.value); setActive(0); }} onKeyDown={onKeyDown} />
      <ul className="mt-3 max-h-72 overflow-y-auto">
        {!matches.length && <li className="py-6 text-center text-sm text-slate-500">No matching page</li>}
        {matches.map((item, i) => (
          <li key={item.to}>
            <button type="button" onClick={() => go(item)} onMouseEnter={() => setActive(i)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ${i === active ? 'bg-brand-600 text-white' : 'text-slate-700'}`}>
              <Icon name={item.icon} />{item.label}
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

export function PasswordDialog({ onClose }) {
  const { user, login } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, run] = useAction();
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));

  const submit = async e => {
    e.preventDefault();
    if (form.newPassword !== form.confirm) { toast('The new passwords do not match', 'warning'); return; }
    const done = await run(async () => {
      const { token } = await api.put('/me/password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      login(token, user);
    }, 'Password changed. Other sessions were signed out.');
    if (done) onClose();
  };

  return (
    <Modal title="Change password" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Current password"><input type="password" className="input" required autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} /></Field>
        <Field label="New password" hint="At least 8 characters"><input type="password" className="input" required minLength={8} autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} /></Field>
        <Field label="Repeat new password"><input type="password" className="input" required minLength={8} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} /></Field>
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
      </form>
    </Modal>
  );
}

export default function Layout({ children, navItems }) {
  const { user, logout } = useAuth();
  const phase = useData('/phase');
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [password, setPassword] = useState(false);
  const main = useRef(null);

  const name = user?.name || user?.leaderName || '';
  const detail = user?.email || (user?.teamCode ? `Team ${user.teamCode}` : '');
  const currentPhase = phase.data?.phases.find(p => p.number === phase.data.currentPhase);

  useEffect(() => { setMobileOpen(false); main.current?.scrollTo(0, 0); }, [pathname]);
  const { reload } = phase;
  useEffect(() => {
    window.addEventListener('captrack:phase', reload);
    return () => window.removeEventListener('captrack:phase', reload);
  }, [reload]);
  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex h-screen h-[100dvh] overflow-hidden">
      <a href="#main" className="sr-only z-50 rounded-lg bg-white px-3 py-2 font-semibold focus:not-sr-only focus:absolute focus:left-3 focus:top-3">Skip to content</a>
      {mobileOpen && <div className="fixed inset-0 z-30 bg-ink-950/50 lg:hidden" onClick={() => setMobileOpen(false)} aria-hidden="true" />}

      <aside className={`stripes fixed inset-y-0 left-0 z-40 flex w-64 flex-col transition-transform duration-300 lg:visible lg:static lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : 'invisible -translate-x-full'}`}>
        <div className="px-5 pb-4 pt-5">
          <Link to="/" aria-label="CapTrack home"><Logo light /></Link>
          <p className="mt-1.5 text-xs font-medium text-blue-100/60">{ROLE_LABEL[user?.role]}{user?.academicYear && ` · AY ${user.academicYear}`}</p>
          {currentPhase && (
            <div className="glass mt-4 px-3 py-2.5" title={currentPhase.description}>
              <p className="text-[10px] font-bold uppercase tracking-widest text-brand-200">Current phase</p>
              <p className="text-sm font-bold text-white">{currentPhase.name}</p>
            </div>
          )}
        </div>
        <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          {navItems.map(item => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon name={item.icon} />{item.label}
              {item.badge > 0 && <span className="ml-auto rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">{item.badge}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3">
          <div className="mb-2 flex items-center gap-3 px-2">
            <Avatar name={name} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{name}</p>
              <p className="truncate text-xs text-blue-100/60">{detail}</p>
            </div>
          </div>
          <button type="button" className="nav-link w-full" onClick={() => setPassword(true)}><Icon name="key" />Change password</button>
          <button type="button" className="nav-link w-full" onClick={() => { logout(); navigate('/login'); }}><Icon name="logout" />Sign out</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="z-20 flex items-center gap-2 border-b border-slate-200/70 bg-white/75 px-4 py-2.5 backdrop-blur sm:px-8">
          <button type="button" className="btn-icon lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Icon name="menu" className="h-5 w-5" /></button>
          <button type="button" onClick={() => setPalette(true)} className="flex w-full max-w-xs items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-500 transition hover:border-brand-300">
            <Icon name="search" /><span className="flex-1 text-left">Jump to…</span><kbd className="hidden rounded border border-slate-200 px-1.5 text-xs sm:inline">Ctrl K</kbd>
          </button>
          <div className="ml-auto"><Notifications /></div>
        </div>
        <main ref={main} id="main" tabIndex={-1} className="grid-paper flex-1 overflow-y-auto focus:outline-none">{children}</main>
      </div>

      {palette && <CommandPalette items={navItems} onClose={() => setPalette(false)} />}
      {password && <PasswordDialog onClose={() => setPassword(false)} />}
    </div>
  );
}
