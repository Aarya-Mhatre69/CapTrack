import React, { useRef, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import Layout from '../components/Layout';
import Icon from '../components/Icon';
import Kanban from '../components/Kanban';
import TeamForm from '../components/TeamForm';
import { Roster } from '../components/TeamDetail';
import useData from '../hooks/useData';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { addDays, dueLabel, daysUntil, fmtDate, isOverdue, istDay, logStreak, mondayOf } from '../lib/format';
import { Badge, Empty, Field, Loaded, Page, PageHeader, Ring, SectionTitle, Segmented, Stat, StatusBadge, useAction } from '../components/ui';
import { AnnouncementCard, AnnouncementFeed, isSuperseded, LogEntryCard, MarksTable, MilestoneRow, ReviewList, SubmissionCard } from '../components/work';

const NAV = [
  { to: '/student', end: true, label: 'Overview', icon: 'home' },
  { to: '/student/project', label: 'Project & team', icon: 'project' },
  { to: '/student/calendar', label: 'Milestones', icon: 'calendar' },
  { to: '/student/kanban', label: 'Task board', icon: 'board' },
  { to: '/student/submissions', label: 'Submissions', icon: 'upload' },
  { to: '/student/logbook', label: 'Weekly logbook', icon: 'book' },
  { to: '/student/marks', label: 'Feedback & marks', icon: 'award' },
  { to: '/student/announcements', label: 'Announcements', icon: 'megaphone' },
];

// ─── Waiting for approval ───────────────────────────────────────────────────
function Gate() {
  const { user, refresh } = useAuth();
  const [busy, run] = useAction();
  const rejected = user.status === 'REJECTED';
  const stage = user.status === 'MENTOR_APPROVED' ? 2 : 1;
  const steps = ['Registered', 'Mentor approval', 'Coordinator activation'];

  return (
    <Page>
      <section className="hero p-6 sm:p-10">
        <div className="relative max-w-2xl">
          <p className="text-sm font-semibold text-blue-100">Team {user.teamCode}</p>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
            {rejected ? 'Your registration needs changes' : stage === 2 ? 'Your mentor said yes' : 'Waiting for your mentor'}
          </h1>
          <p className="mt-2 text-blue-100">
            {rejected && 'Fix the details below and send your request again.'}
            {!rejected && stage === 2 && 'The coordinator will activate your team next.'}
            {!rejected && stage === 1 && (user.requestedMentor ? `Your request is with ${user.requestedMentor.name}.` : 'No mentor is assigned yet. Your coordinator can assign one.')}
          </p>
          {!rejected && <button type="button" className="btn-white mt-5" onClick={refresh}>Check status</button>}
        </div>
      </section>

      {user.rejectionReason && (
        <div className="card border-l-4 border-l-amber-500 p-5">
          <p className="text-sm font-bold text-ink-900">{rejected ? 'Reason given' : 'Note from your coordinator'}</p>
          <p className="mt-1 text-sm text-slate-600">{user.rejectionReason}</p>
        </div>
      )}

      {rejected ? (
        <div className="card mx-auto max-w-xl p-6">
          <TeamForm initial={user} submitLabel="Resubmit registration" busy={busy}
            onSubmit={body => run(async () => { await api.put('/student/registration', body); await refresh(); }, 'Sent to your mentor')} />
        </div>
      ) : (
        <ol className="card grid gap-4 p-6 sm:grid-cols-3">
          {steps.map((label, i) => (
            <li key={label} className="flex items-center gap-3" aria-current={i === stage ? 'step' : undefined}>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold ${i < stage ? 'bg-emerald-100 text-emerald-700' : i === stage ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                {i < stage ? <Icon name="check" /> : i + 1}
              </span>
              <span className="text-sm font-semibold">{label}</span>
            </li>
          ))}
        </ol>
      )}
    </Page>
  );
}

// ─── Overview ───────────────────────────────────────────────────────────────
// The single most useful thing the team can do right now.
function nextAction(team) {
  const returned = team.logbook.find(l => l.status === 'RETURNED');
  const changes = team.milestones.find(m => m.status === 'REJECTED');
  const open = team.milestones.find(m => m.status === 'PENDING');
  const loggedThisWeek = team.logbook.some(l => istDay(l.weekStart) === mondayOf());
  if (!team.projectTitle) return { title: 'Add your project title', text: 'It appears on your interaction sheet and reports.', to: '/student/project', cta: 'Add project' };
  if (changes) return { title: `Resubmit “${changes.title}”`, text: 'Your mentor asked for changes.', to: '/student/submissions', cta: 'Upload new version' };
  if (returned) return { title: 'Fix a returned logbook entry', text: returned.mentorRemark, to: '/student/logbook', cta: 'Open logbook' };
  if (open && daysUntil(open.deadline) <= 7) return { title: open.title, text: dueLabel(open.deadline), to: '/student/submissions', cta: 'Upload work' };
  if (!loggedThisWeek) return { title: 'Write this week’s logbook entry', text: 'It takes two minutes and your mentor signs it.', to: '/student/logbook', cta: 'Write entry' };
  if (open) return { title: `Next: ${open.title}`, text: dueLabel(open.deadline), to: '/student/kanban', cta: 'Plan tasks' };
  return { title: 'You are up to date', text: 'No open milestones right now.', to: '/student/kanban', cta: 'Open task board' };
}

function Home({ team }) {
  const announcements = useData('/announcements');
  const approved = team.milestones.filter(m => m.status === 'APPROVED').length;
  const progress = team.milestones.length ? Math.round((approved / team.milestones.length) * 100) : 0;
  const streak = logStreak(team.logbook);
  const open = team.milestones.filter(m => ['PENDING', 'REJECTED'].includes(m.status));
  const action = nextAction(team);
  const latest = announcements.data || [];

  return (
    <Page>
      <section className="hero p-6 sm:p-8">
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-blue-100">Team {team.teamCode} · {team.mentor ? `Mentored by ${team.mentor.name}` : 'No mentor assigned'}</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-4xl">Hi {team.leaderName.split(' ')[0]}, {team.projectTitle ? 'keep building.' : 'let’s get started.'}</h1>
            <div className="glass mt-5 flex max-w-xl flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-widest text-brand-100">Up next</p>
                <p className="font-bold">{action.title}</p>
                <p className="line-clamp-1 text-sm text-blue-100">{action.text}</p>
              </div>
              <Link to={action.to} className="btn-white">{action.cta}<Icon name="arrow" /></Link>
            </div>
          </div>
          <Ring value={progress} size={140} label="complete" onDark />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Milestones approved" value={`${approved}/${team.milestones.length}`} icon="check" tone="green" />
        <Stat label="Overdue" value={team.milestones.filter(isOverdue).length} icon="clock" tone={team.milestones.some(isOverdue) ? 'red' : 'brand'} />
        <Stat label="Logbook streak" value={`${streak} wk`} hint={streak ? 'Keep it going' : 'Log this week to start one'} icon="flame" tone="amber" />
        <Stat label="Weeks signed" value={team.logbook.filter(l => l.status === 'SIGNED').length} icon="book" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <SectionTitle title="Deadlines"><Link to="/student/calendar" className="link text-sm">Calendar</Link></SectionTitle>
          {open.length ? (
            <ul className="space-y-2">
              {open.slice(0, 4).map(m => (
                <li key={m.id} className="card flex items-center gap-3 p-4">
                  <div className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl ${isOverdue(m) ? 'bg-red-50 text-red-700' : 'bg-brand-50 text-brand-800'}`}>
                    <span className="text-lg font-extrabold leading-none">{fmtDate(m.deadline, { day: 'numeric' })}</span>
                    <span className="text-[10px] font-bold uppercase">{fmtDate(m.deadline, { month: 'short' })}</span>
                  </div>
                  <div className="min-w-0 flex-1"><p className="truncate font-semibold">{m.title}</p><p className={`text-sm ${isOverdue(m) ? 'font-semibold text-red-700' : 'text-slate-500'}`}>{dueLabel(m.deadline)}</p></div>
                  {m.status === 'REJECTED' && <StatusBadge status={m.status} />}
                </li>
              ))}
            </ul>
          ) : <Empty icon="calendar" title="Nothing due" text="New milestones from your coordinator appear here." />}
        </section>
        <section>
          <SectionTitle title="Announcements"><Link to="/student/announcements" className="link text-sm">All</Link></SectionTitle>
          {latest.length
            ? <div className="space-y-2">{latest.slice(0, 3).map(a => <AnnouncementCard key={a.id} announcement={a} />)}</div>
            : <Empty icon="megaphone" title={announcements.error || 'No announcements yet'} />}
        </section>
      </div>
    </Page>
  );
}

// ─── Project ────────────────────────────────────────────────────────────────
function Project({ team, reload }) {
  const [form, setForm] = useState({ title: team.projectTitle, description: team.projectDescription });
  const [editing, setEditing] = useState(!team.projectTitle);
  const [busy, run] = useAction();
  const submit = async e => {
    e.preventDefault();
    if (await run(() => api.put('/student/project', form), 'Project saved')) { setEditing(false); reload(); }
  };
  return (
    <Page>
      <PageHeader eyebrow={`Team ${team.teamCode}`} title="Project & team">
        {!editing && <button type="button" className="btn-secondary" onClick={() => setEditing(true)}><Icon name="edit" />Edit project</button>}
      </PageHeader>
      {editing ? (
        <form onSubmit={submit} className="card space-y-4 p-6">
          <Field label="Project title" required><input className="input" maxLength={200} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></Field>
          <Field label="Description" hint="What problem it solves, and how."><textarea className="input" rows={6} maxLength={5000} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></Field>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save project'}</button>
            {team.projectTitle && <button type="button" className="btn-secondary" onClick={() => { setForm({ title: team.projectTitle, description: team.projectDescription }); setEditing(false); }}>Cancel</button>}
          </div>
        </form>
      ) : (
        <div className="card p-6">
          <h2 className="text-lg font-bold text-ink-900">{team.projectTitle}</h2>
          <p className="mt-2 max-w-[70ch] whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{team.projectDescription || 'No description yet.'}</p>
        </div>
      )}
      <section><SectionTitle title="Team members" /><Roster team={team} /></section>
    </Page>
  );
}

// ─── Milestone calendar ─────────────────────────────────────────────────────
const CHIP = { PENDING: 'bg-slate-200 text-slate-800', SUBMITTED: 'bg-brand-100 text-brand-800', APPROVED: 'bg-emerald-100 text-emerald-800', REJECTED: 'bg-amber-100 text-amber-900' };

function Calendar({ team }) {
  const today = istDay();
  const [month, setMonth] = useState(today.slice(0, 7));
  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const move = delta => setMonth(new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7));
  const title = new Date(`${first}T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <Page>
      <PageHeader eyebrow="Schedule" title="Milestones" />
      <div className="card p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink-900" aria-live="polite">{title}</h2>
          <div className="flex gap-1">
            <button type="button" className="btn-icon border border-slate-200" onClick={() => move(-1)} aria-label="Previous month"><Icon name="chevron" className="h-4 w-4 rotate-180" /></button>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setMonth(today.slice(0, 7))}>Today</button>
            <button type="button" className="btn-icon border border-slate-200" onClick={() => move(1)} aria-label="Next month"><Icon name="chevron" /></button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-slate-500">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d}>{d}</div>)}</div>
        <div className="mt-2 grid grid-cols-7 gap-1">
          {Array.from({ length: lead }, (_, i) => <div key={`blank${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const day = addDays(first, i);
            const due = team.milestones.filter(x => istDay(x.deadline) === day);
            return (
              <div key={day} className={`min-h-16 min-w-0 rounded-xl border p-1.5 sm:min-h-24 ${day === today ? 'border-brand-500 bg-brand-50' : 'border-slate-100'}`}>
                <span className={`text-xs font-bold ${day === today ? 'text-brand-700' : 'text-slate-500'}`}>{i + 1}</span>
                {due.map(x => <p key={x.id} title={x.title} className={`mt-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${CHIP[x.status]}`}>{x.title}</p>)}
              </div>
            );
          })}
        </div>
      </div>
      {team.milestones.length ? (
        <ul className="space-y-3">{team.milestones.map(x => <li key={x.id} className="card space-y-3 p-5"><MilestoneRow milestone={x} /><ReviewList reviews={x.reviews} /></li>)}</ul>
      ) : <Empty icon="flag" title="No milestones yet" />}
    </Page>
  );
}

// ─── Submissions ────────────────────────────────────────────────────────────
const MAX_FILES = 5;
// Some hosts limit the whole request, so a smaller limit then applies to all files together.
const HOST_LIMIT_MB = Number(process.env.REACT_APP_MAX_UPLOAD_MB) || 0;
const MAX_MB = HOST_LIMIT_MB || 10;
const MAX_BYTES = MAX_MB * 1024 * 1024;

function DropZone({ files, onChange }) {
  const toast = useToast();
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const add = list => {
    const incoming = Array.from(list);
    const good = incoming.filter(f => /\.pdf$/i.test(f.name) && f.size <= MAX_BYTES);
    if (good.length < incoming.length) toast(`Only PDF files up to ${MAX_MB} MB can be added`, 'warning');
    if (HOST_LIMIT_MB && [...files, ...good].reduce((sum, f) => sum + f.size, 0) > MAX_BYTES) {
      toast(`All files together must be under ${HOST_LIMIT_MB} MB`, 'warning');
      return;
    }
    if (files.length + good.length > MAX_FILES) toast(`You can attach up to ${MAX_FILES} files`, 'warning');
    onChange([...files, ...good].slice(0, MAX_FILES));
  };
  return (
    <div>
      <div onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${over ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-slate-50'}`}>
        <Icon name="upload" className="mx-auto h-7 w-7 text-brand-600" />
        <p className="mt-2 text-sm font-semibold">Drag PDF files here, or <button type="button" className="link" onClick={() => input.current.click()}>browse</button></p>
        <p className="text-xs text-slate-500">Up to {MAX_FILES} files, {MAX_MB} MB {HOST_LIMIT_MB ? 'in total' : 'each'}</p>
        <input ref={input} type="file" accept=".pdf,application/pdf" multiple className="sr-only" tabIndex={-1} aria-label="Choose PDF files" onChange={e => { add(e.target.files); e.target.value = ''; }} />
      </div>
      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((f, i) => (
            <li key={`${f.name}${i}`} className="well flex items-center gap-2 px-3 py-1.5 text-sm">
              <Icon name="project" className="h-4 w-4 text-brand-600" /><span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="text-xs text-slate-500">{(f.size / 1048576).toFixed(1)} MB</span>
              <button type="button" className="btn-icon h-7 w-7" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((_, x) => x !== i))}><Icon name="close" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Submissions({ team, reload }) {
  const [form, setForm] = useState({ title: '', description: '', milestoneId: '' });
  const [files, setFiles] = useState([]);
  const [busy, run] = useAction();
  const toast = useToast();
  const open = team.milestones.filter(m => m.status !== 'APPROVED');

  const submit = async e => {
    e.preventDefault();
    if (!files.length) { toast('Attach at least one PDF', 'warning'); return; }
    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => data.append(k, v));
    files.forEach(f => data.append('files', f));
    if (await run(() => api.post('/student/submissions', data), 'Submitted. Your mentor has been notified.')) {
      setForm({ title: '', description: '', milestoneId: '' });
      setFiles([]);
      reload();
    }
  };
  const chosen = open.find(m => m.id === form.milestoneId);

  return (
    <Page>
      <PageHeader eyebrow="Deliverables" title="Submissions">
        <button type="button" className="btn-secondary" onClick={() => run(() => api.download('/reports/pdf/me', `interaction_${team.teamCode}.pdf`))}><Icon name="download" />Interaction sheet</button>
      </PageHeader>
      {open.length ? (
        <form onSubmit={submit} className="card space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Milestone" required hint={chosen ? `${dueLabel(chosen.deadline)}${daysUntil(chosen.deadline) < 0 ? '. This upload will be marked late.' : ''}` : undefined}>
              <select className="input" value={form.milestoneId} onChange={e => setForm(f => ({ ...f, milestoneId: e.target.value }))}>
                <option value="">Select a milestone</option>
                {open.map(m => <option key={m.id} value={m.id}>{m.title}{m.status === 'REJECTED' ? ' (changes requested)' : m.status === 'SUBMITTED' ? ' (replace pending version)' : ''}</option>)}
              </select>
            </Field>
            <Field label="Title" required><input className="input" maxLength={200} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></Field>
          </div>
          <Field label="Notes for your mentor"><textarea className="input" rows={2} maxLength={3000} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></Field>
          <DropZone files={files} onChange={setFiles} />
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Uploading…' : 'Submit'}</button>
        </form>
      ) : <Empty icon="check" title="No milestone needs an upload" text={team.milestones.length ? 'All your milestones are approved.' : 'Your coordinator has not set a milestone yet.'} />}
      <div className="space-y-3">
        {team.submissions.map(s => <SubmissionCard key={s.id} submission={s} superseded={isSuperseded(s, team.submissions)} />)}
      </div>
    </Page>
  );
}

// ─── Weekly logbook ─────────────────────────────────────────────────────────
function Logbook({ team, reload }) {
  const weeks = [0, 1, 2, 3].map(n => addDays(mondayOf(), -7 * n));
  const returned = team.logbook.filter(l => l.status === 'RETURNED').map(l => istDay(l.weekStart));
  const choices = [...new Set([...weeks, ...returned])].filter(w => !team.logbook.some(l => istDay(l.weekStart) === w && l.status === 'SIGNED'));
  const entryFor = week => team.logbook.find(l => istDay(l.weekStart) === week);
  const draft = week => {
    const e = entryFor(week);
    return { weekOf: week, workDone: e?.workDone || '', nextPlan: e?.nextPlan || '', blockers: e?.blockers || '' };
  };
  const [form, setForm] = useState(() => draft(returned[0] || choices[0] || ''));
  const [busy, run] = useAction();
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));
  const submit = async e => {
    e.preventDefault();
    if (await run(() => api.put('/student/logbook', form), 'Logbook entry sent to your mentor')) reload();
  };
  const streak = logStreak(team.logbook);

  return (
    <Page>
      <PageHeader eyebrow="Interaction record" title="Weekly logbook" subtitle="One entry a week. Your mentor signs it, and signed weeks print on your interaction sheet.">
        {streak > 0 && <Badge tone="amber"><Icon name="flame" />{streak}-week streak</Badge>}
      </PageHeader>
      {choices.length ? (
        <form onSubmit={submit} className="card space-y-4 p-6">
          <Field label="Week" className="max-w-xs">
            <select className="input" value={form.weekOf} onChange={e => setForm(draft(e.target.value))}>
              {choices.map(w => <option key={w} value={w}>Week of {fmtDate(w)}{entryFor(w) ? ' (edit)' : ''}</option>)}
            </select>
          </Field>
          <Field label="What did the team get done?" required hint="At least 10 characters"><textarea className="input" rows={4} minLength={10} maxLength={4000} value={form.workDone} onChange={set('workDone')} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Plan for next week" required><textarea className="input" rows={3} maxLength={2000} value={form.nextPlan} onChange={set('nextPlan')} /></Field>
            <Field label="Blockers or questions for your mentor"><textarea className="input" rows={3} maxLength={2000} value={form.blockers} onChange={set('blockers')} /></Field>
          </div>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : entryFor(form.weekOf) ? 'Update entry' : 'Send for signature'}</button>
        </form>
      ) : <Empty icon="check" title="Recent weeks are all signed" />}
      <div className="space-y-3">{team.logbook.map(e => <LogEntryCard key={e.id} entry={e} />)}</div>
    </Page>
  );
}

// ─── Feedback and marks ─────────────────────────────────────────────────────
function Marks({ team }) {
  const [tab, setTab] = useState(team.evaluations.length ? 'marks' : 'feedback');
  const feedback = [
    ...team.milestones.flatMap(m => m.reviews.map(r => ({ ...r, context: `Milestone · ${m.title}` }))),
    ...team.submissions.flatMap(s => s.reviews.map(r => ({ ...r, context: `${s.title} · v${s.version}` }))),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return (
    <Page>
      <PageHeader eyebrow="Assessment" title="Feedback & marks" />
      <Segmented label="Assessment view" value={tab} onChange={setTab} options={[['marks', 'Marks', team.evaluations.length], ['feedback', 'Feedback', feedback.length]]} />
      {tab === 'marks' && (team.evaluations.length
        ? <div className="space-y-4">{team.evaluations.map(e => <MarksTable key={e.id} evaluation={e} />)}</div>
        : <Empty icon="award" title="No marks published yet" text="Marks appear here once your mentor publishes them." />)}
      {tab === 'feedback' && (feedback.length
        ? <div className="space-y-4">{feedback.map(f => <div key={f.id} className="space-y-1.5"><p className="text-sm font-bold text-ink-900">{f.context}</p><ReviewList reviews={[f]} /></div>)}</div>
        : <Empty icon="chat" title="No feedback yet" />)}
    </Page>
  );
}

const Board = ({ team }) => (
  <Page wide>
    <PageHeader eyebrow="Plan the work" title="Task board" subtitle="Drag cards to reorder them or move them between columns. Your mentor can see this board." />
    <Kanban editable members={[team.leaderName, ...team.members.map(m => m.name)]} />
  </Page>
);

function Workspace() {
  const state = useData('/student/workspace');
  const withTeam = Component => (state.data
    ? <Component team={state.data} reload={state.reload} />
    : <Page><Loaded state={state}>{() => null}</Loaded></Page>);
  return (
    <Routes>
      <Route index element={withTeam(Home)} />
      <Route path="project" element={withTeam(Project)} />
      <Route path="calendar" element={withTeam(Calendar)} />
      <Route path="kanban" element={withTeam(Board)} />
      <Route path="submissions" element={withTeam(Submissions)} />
      <Route path="logbook" element={withTeam(Logbook)} />
      <Route path="marks" element={withTeam(Marks)} />
      <Route path="feedback" element={<Navigate to="/student/marks" replace />} />
      <Route path="announcements" element={<Page><PageHeader eyebrow="Notices" title="Announcements" /><AnnouncementFeed /></Page>} />
      <Route path="*" element={<Navigate to="/student" replace />} />
    </Routes>
  );
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const active = user.status === 'ACTIVE';
  return (
    <Layout navItems={active ? NAV : NAV.slice(0, 1)}>
      {active ? <Workspace /> : <Gate />}
    </Layout>
  );
}
