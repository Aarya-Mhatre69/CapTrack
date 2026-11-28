import React from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import useData from '../../hooks/useData';
import { api } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import Icon from '../../components/Icon';
import { Badge, Bar as Meter, Empty, Loaded, Page, Ring, SectionTitle, Stat, useAction } from '../../components/ui';

// Two series, checked for colour-blind separation and contrast on white.
const SERIES = [['submissions', 'Submissions', '#2250E0'], ['logbook', 'Logbook entries', '#0D9488']];
const Dot = ({ color }) => <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color }} />;

function Activity({ weeks }) {
  const data = weeks.map(w => ({ ...w, label: fmtDate(`${w.week}T12:00:00+05:30`, { day: 'numeric', month: 'short' }) }));
  return (
    <figure className="card p-5">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-ink-900">Activity, last 8 weeks</span>
        <span className="flex gap-4">{SERIES.map(([key, name, color]) => <span key={key} className="flex items-center gap-1.5 text-xs font-medium text-slate-600"><Dot color={color} />{name}</span>)}</span>
      </figcaption>
      <ResponsiveContainer width="100%" height={230}>
        <BarChart data={data} barGap={2} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
          <CartesianGrid vertical={false} stroke="#E9EEF9" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748B' }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748B' }} />
          <Tooltip cursor={{ fill: '#EEF4FF' }} contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
          {SERIES.map(([key, name, color]) => <Bar key={key} dataKey={key} name={name} fill={color} isAnimationActive={false} radius={[4, 4, 0, 0]} maxBarSize={18} />)}
        </BarChart>
      </ResponsiveContainer>
      <details className="mt-2 text-xs text-slate-600">
        <summary className="cursor-pointer font-semibold">Show as table</summary>
        <table className="mt-2 w-full text-left">
          <thead><tr><th>Week of</th><th>Submissions</th><th>Logbook entries</th></tr></thead>
          <tbody>{data.map(d => <tr key={d.week}><td>{d.label}</td><td>{d.submissions}</td><td>{d.logbook}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

// Part-to-whole as one labelled bar: status colours always come with their name and count.
function Breakdown({ title, parts, empty }) {
  const sum = parts.reduce((a, p) => a + p.value, 0);
  return (
    <div className="card p-5">
      <p className="font-bold text-ink-900">{title}</p>
      {sum ? (
        <>
          <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {parts.filter(p => p.value).map(p => <div key={p.label} className={p.color} style={{ flexGrow: p.value }} title={`${p.label}: ${p.value}`} />)}
          </div>
          <ul className="mt-4 space-y-2">
            {parts.map(p => (
              <li key={p.label} className="flex items-center gap-2 text-sm">
                <span className={`h-2.5 w-2.5 rounded-sm ${p.color}`} /><span className="text-slate-600">{p.label}</span>
                <span className="ml-auto font-bold tabular-nums text-ink-900">{p.value}</span>
              </li>
            ))}
          </ul>
        </>
      ) : <p className="py-8 text-center text-sm text-slate-500">{empty}</p>}
    </div>
  );
}

export default function Cockpit() {
  const state = useData('/coordinator/overview');
  const phase = useData('/phase');
  const [busy, run] = useAction();
  const currentPhase = phase.data?.phases.find(p => p.number === phase.data.currentPhase);

  return (
    <Page wide>
      <Loaded state={state}>
        {o => {
          const logged = o.logbook.activeTeams ? Math.round((o.logbook.loggedThisWeek / o.logbook.activeTeams) * 100) : 0;
          const todo = [
            o.teams.MENTOR_APPROVED && ['/coordinator/pending', `${o.teams.MENTOR_APPROVED} team(s) to activate`],
            o.mentorsAwaitingApproval && ['/coordinator/mentors', `${o.mentorsAwaitingApproval} mentor account(s) to approve`],
          ].filter(Boolean);
          return (
            <>
              <section className="hero p-6 sm:p-8">
                <div className="relative flex flex-wrap items-center justify-between gap-6">
                  <div>
                    <p className="text-sm font-semibold text-blue-100">{currentPhase?.name || 'Coordinator cockpit'}</p>
                    <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-4xl">The whole programme at a glance</h1>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {todo.map(([to, text]) => <Link key={to} to={to} className="btn-white">{text}<Icon name="arrow" /></Link>)}
                      <button type="button" className="btn-ghost-light" disabled={busy} onClick={() => run(() => api.download('/reports/excel', 'captrack_report.xlsx'))}><Icon name="download" />Export Excel report</button>
                    </div>
                  </div>
                  <Ring value={logged} size={140} label="logged this week" onDark />
                </div>
              </section>

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Stat label="Active teams" value={o.teams.ACTIVE} hint={`${o.teams.total} registered`} icon="users" />
                <Stat label="Reviews waiting" value={o.pendingReviews} hint="Latest versions without feedback" icon="clipboard" tone={o.pendingReviews ? 'amber' : 'green'} />
                <Stat label="Overdue milestones" value={o.milestones.overdue} icon="clock" tone={o.milestones.overdue ? 'red' : 'green'} />
                <Stat label="Logbooks this week" value={`${o.logbook.loggedThisWeek}/${o.logbook.activeTeams}`} icon="book" />
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2"><Activity weeks={o.weeklyActivity} /></div>
                <Breakdown title="Milestones" empty="No milestones yet" parts={[
                  { label: 'Approved', value: o.milestones.APPROVED, color: 'bg-emerald-600' },
                  { label: 'In review', value: o.milestones.SUBMITTED, color: 'bg-brand-600' },
                  { label: 'Changes requested', value: o.milestones.REJECTED, color: 'bg-amber-500' },
                  { label: 'To do', value: o.milestones.PENDING, color: 'bg-slate-300' },
                ]} />
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <section className="lg:col-span-2">
                  <SectionTitle title="Teams that need attention" />
                  {o.needsAttention.length ? (
                    <ul className="space-y-2">
                      {o.needsAttention.map(t => (
                        <li key={t.id}>
                          <Link to={`/coordinator/teams/${t.id}`} className="card-hover flex flex-wrap items-center gap-3 p-4">
                            <span className="font-mono font-bold text-brand-700">{t.teamCode}</span>
                            <span className="font-semibold">{t.leaderName}</span>
                            <span className="ml-auto flex flex-wrap gap-1.5">{t.reasons.map(r => <Badge key={r} tone={r.includes('overdue') ? 'red' : 'amber'}>{r}</Badge>)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : <Empty icon="check" title="Every active team is on track" />}
                </section>
                <div className="space-y-6">
                  <Breakdown title="Teams" empty="No teams yet" parts={[
                    { label: 'Active', value: o.teams.ACTIVE, color: 'bg-emerald-600' },
                    { label: 'Mentor approved', value: o.teams.MENTOR_APPROVED, color: 'bg-brand-600' },
                    { label: 'Awaiting mentor', value: o.teams.PENDING, color: 'bg-amber-500' },
                    { label: 'Rejected', value: o.teams.REJECTED, color: 'bg-red-600' },
                  ]} />
                  <div className="card p-5">
                    <p className="font-bold text-ink-900">Mentor load</p>
                    <ul className="mt-3 space-y-3">
                      {o.mentorLoad.map(m => (
                        <li key={m.id}>
                          <p className="mb-1 flex justify-between text-sm"><span className="truncate">{m.name}</span><span className="font-bold tabular-nums">{m.count}/{m.max}</span></p>
                          <Meter value={m.count} max={m.max} label={`${m.name}: ${m.count} of ${m.max} teams`} />
                        </li>
                      ))}
                      {!o.mentorLoad.length && <li className="text-sm text-slate-500">No approved mentors yet</li>}
                    </ul>
                  </div>
                </div>
              </div>
            </>
          );
        }}
      </Loaded>
    </Page>
  );
}
