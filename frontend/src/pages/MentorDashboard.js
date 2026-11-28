import React, { useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import Layout from '../components/Layout';
import Icon from '../components/Icon';
import TeamDetail, { Roster, roster } from '../components/TeamDetail';
import useData from '../hooks/useData';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { fmtDate, istDay, maxMarks, mondayOf, total } from '../lib/format';
import { Avatar, Badge, Bar, Confirm, Empty, Field, Loaded, Page, PageHeader, SectionTitle, Segmented, Stat, TeamStatus, useAction } from '../components/ui';
import { AnnouncementFeed, isSuperseded, LogEntryCard, SubmissionCard } from '../components/work';

const teamName = t => t.projectTitle || `${t.leaderName}'s team`;

// Submissions that still need this mentor: newest version, no review yet.
const reviewQueue = teams => teams.filter(t => t.status === 'ACTIVE').flatMap(t => t.submissions
  .filter(s => !s.reviews.length && !isSuperseded(s, t.submissions))
  .map(s => ({ ...s, team: t })));
const logQueue = teams => teams.flatMap(t => t.logbook.filter(l => l.status === 'SUBMITTED').map(l => ({ ...l, team: t })));

function TeamTile({ team }) {
  const approved = team.milestones.filter(m => m.status === 'APPROVED').length;
  const loggedThisWeek = team.logbook.some(l => istDay(l.weekStart) === mondayOf());
  return (
    <Link to={`/mentor/teams/${team.id}`} className="card-hover block p-5">
      <div className="flex items-start gap-3">
        <Avatar name={team.leaderName} className="h-11 w-11 text-sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-ink-900">{teamName(team)}</p>
          <p className="truncate text-sm text-slate-500">{team.teamCode} · {team.leaderName}</p>
        </div>
      </div>
      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs font-semibold text-slate-500"><span>Milestones</span><span>{approved} of {team.milestones.length}</span></div>
        <Bar value={approved} max={team.milestones.length} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {team.status !== 'ACTIVE' && <TeamStatus status={team.status} />}
        {team.status === 'ACTIVE' && <Badge tone={loggedThisWeek ? 'green' : 'slate'}>{loggedThisWeek ? 'Logged this week' : 'No log this week'}</Badge>}
      </div>
    </Link>
  );
}

function Home({ teams, pending, capacity }) {
  const { user } = useAuth();
  const reviews = reviewQueue(teams);
  const logs = logQueue(teams);
  return (
    <Page>
      <section className="hero p-6 sm:p-8">
        <div className="relative">
          <p className="text-sm font-semibold text-blue-100">{user.department || 'Faculty'}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-4xl">Welcome, {user.name}</h1>
          <p className="mt-2 max-w-xl text-blue-100">
            {pending.length + reviews.length + logs.length
              ? `Items waiting for you: ${pending.length + reviews.length + logs.length}.`
              : 'Nothing is waiting for you right now.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/mentor/reviews" className="btn-white">Review submissions</Link>
            <Link to="/mentor/logbook" className="btn-ghost-light">Sign logbooks</Link>
          </div>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Teams you guide" value={capacity ? `${capacity.used}/${capacity.max}` : teams.length} hint="Current load and limit" icon="users" />
        <Stat label="Team requests" value={pending.length} icon="shield" tone={pending.length ? 'amber' : 'brand'} />
        <Stat label="Submissions to review" value={reviews.length} icon="clipboard" tone={reviews.length ? 'amber' : 'green'} />
        <Stat label="Logbooks to sign" value={logs.length} icon="book" tone={logs.length ? 'amber' : 'green'} />
      </div>
      <section>
        <SectionTitle title="Your teams"><Link to="/mentor/teams" className="link text-sm">All teams</Link></SectionTitle>
        {teams.length
          ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{teams.map(t => <TeamTile key={t.id} team={t} />)}</div>
          : <Empty icon="users" title="No teams yet" text="Approve a request to start guiding a team." />}
      </section>
    </Page>
  );
}

function Approvals({ state, reload }) {
  const [rejecting, setRejecting] = useState(null);
  const [busy, run] = useAction();
  const approve = async id => { await run(() => api.post(`/mentor/approve-team/${id}`), 'Approved and sent to the coordinator'); reload(); };
  return (
    <Page>
      <PageHeader eyebrow="Onboarding" title="Team requests" subtitle="Teams that asked for you as their mentor." />
      <Loaded state={state}>
        {teams => (teams.length ? (
          <div className="space-y-4">
            {teams.map(t => (
              <article key={t.id} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-ink-900">Team {t.teamCode}</h2>
                  <Badge tone="brand">{t.type}</Badge>
                  <span className="text-sm text-slate-500">Registered {fmtDate(t.createdAt)} · {t.leader.department}</span>
                </div>
                {t.rejectionReason && <p className="text-sm text-amber-800">Sent back earlier: {t.rejectionReason}</p>}
                <Roster team={t} />
                <div className="flex gap-2">
                  <button type="button" className="btn-success" disabled={busy} onClick={() => approve(t.id)}><Icon name="check" />Approve team</button>
                  <button type="button" className="btn-danger" disabled={busy} onClick={() => setRejecting(t)}>Reject</button>
                </div>
              </article>
            ))}
          </div>
        ) : <Empty icon="shield" title="No pending requests" />)}
      </Loaded>
      {rejecting && (
        <Confirm title={`Reject team ${rejecting.teamCode}`} message="The team can correct its details and apply again." reasonLabel="What should they change?" reasonRequired
          confirmLabel="Reject" tone="btn-danger" onClose={() => setRejecting(null)}
          onConfirm={async reason => { await api.post(`/mentor/reject-team/${rejecting.id}`, { reason }); reload(); }} />
      )}
    </Page>
  );
}

const Teams = ({ teams }) => (
  <Page>
    <PageHeader eyebrow="Supervision" title="My teams" />
    {teams.length
      ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{teams.map(t => <TeamTile key={t.id} team={t} />)}</div>
      : <Empty icon="users" title="No teams assigned" />}
  </Page>
);

function Reviews({ teams, reload }) {
  const [tab, setTab] = useState('queue');
  const queue = reviewQueue(teams);
  const all = teams.flatMap(t => t.submissions.map(s => ({ ...s, team: t }))).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const list = tab === 'queue' ? [...queue].reverse() : all;
  return (
    <Page>
      <PageHeader eyebrow="Assessment" title="Reviews" subtitle="Approving a submission also approves its milestone." />
      <Segmented label="Review filter" value={tab} onChange={setTab} options={[['queue', 'Waiting', queue.length], ['all', 'All submissions', all.length]]} />
      {list.length ? (
        <div className="space-y-4">
          {list.map(s => (
            <SubmissionCard key={s.id} submission={s} teamLabel={`${s.team.teamCode} · ${s.team.leaderName}`} superseded={isSuperseded(s, s.team.submissions)}
              canReview={s.team.status === 'ACTIVE'} onReviewed={reload} />
          ))}
        </div>
      ) : <Empty icon="check" title={tab === 'queue' ? 'You are all caught up' : 'No submissions yet'} />}
    </Page>
  );
}

function SignControls({ entry, reload }) {
  const [remark, setRemark] = useState('');
  const [busy, run] = useAction();
  const act = async (action, message) => {
    if (await run(() => api.post(`/mentor/logbook/${entry.id}/sign`, { action, remark }), message)) reload();
  };
  return (
    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
      <input className="input min-w-48 flex-1" aria-label="Remark" placeholder="Remark (required to return)" maxLength={1000} value={remark} onChange={e => setRemark(e.target.value)} />
      <button type="button" className="btn-success" disabled={busy} onClick={() => act('SIGN', 'Signed')}><Icon name="check" />Sign</button>
      <button type="button" className="btn-secondary" disabled={busy || !remark.trim()} onClick={() => act('RETURN', 'Returned to the team')}>Return</button>
    </div>
  );
}

function Logbooks({ teams, reload }) {
  const queue = logQueue(teams).sort((a, b) => new Date(a.weekStart) - new Date(b.weekStart));
  return (
    <Page>
      <PageHeader eyebrow="Interaction record" title="Logbooks to sign" subtitle="A signed week is locked and printed on the team's interaction sheet." />
      {queue.length
        ? <div className="space-y-4">{queue.map(e => <LogEntryCard key={e.id} entry={e} teamLabel={`${e.team.teamCode} · ${teamName(e.team)}`} actions={<SignControls entry={e} reload={reload} />} />)}</div>
        : <Empty icon="book" title="No entries waiting" />}
    </Page>
  );
}

// ─── Marking sheet ──────────────────────────────────────────────────────────
function MarkSheet({ team, rubric, existing, reload }) {
  const criteria = existing?.criteria || rubric.criteria;
  const [rows, setRows] = useState(() => roster(team).map(m => {
    const saved = existing?.scores.find(r => r.rollNumber === m.rollNumber && r.name === m.name);
    return { name: m.name, rollNumber: m.rollNumber, marks: criteria.map((_, i) => saved?.marks[i] ?? '') };
  }));
  const [remarks, setRemarks] = useState(existing?.remarks || '');
  const [publishing, setPublishing] = useState(false);
  const [busy, run] = useAction();
  const locked = existing?.published || !rubric.open || team.status !== 'ACTIVE';
  const complete = rows.every(r => r.marks.every(m => m !== ''));

  const setMark = (row, i, value) => setRows(list => list.map((r, x) => (x === row ? { ...r, marks: r.marks.map((m, y) => (y === i ? value : m)) } : r)));
  const save = published => api.put('/mentor/evaluations', {
    rubricId: rubric.id, teamId: team.id, remarks, published,
    scores: rows.map(r => ({ ...r, marks: r.marks.map(Number) })),
  });

  return (
    <form className="card overflow-hidden" onSubmit={async e => { e.preventDefault(); if (await run(() => save(false), 'Draft saved')) reload(); }}>
      <div className="overflow-x-auto">
        <table className="table w-full">
          <thead><tr><th>Student</th>{criteria.map(c => <th key={c.name}>{c.name} /{c.maxMarks}</th>)}<th>Total /{maxMarks(criteria)}</th></tr></thead>
          <tbody>
            {rows.map((r, row) => (
              <tr key={`${r.rollNumber}${r.name}`}>
                <td className="font-semibold">{r.name}<span className="block text-xs font-normal text-slate-500">{r.rollNumber}</span></td>
                {criteria.map((c, i) => (
                  <td key={c.name}>
                    <input type="number" className="input w-20 tabular-nums" min={0} max={c.maxMarks} step="0.5" required disabled={locked}
                      aria-label={`${c.name} marks for ${r.name}`} value={r.marks[i]} onChange={e => setMark(row, i, e.target.value)} />
                  </td>
                ))}
                <td className="text-lg font-extrabold tabular-nums text-brand-700">{total(r.marks)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 border-t border-slate-100 p-5">
        <Field label="Remarks for the team"><textarea className="input" rows={2} maxLength={2000} disabled={locked} value={remarks} onChange={e => setRemarks(e.target.value)} /></Field>
        {locked ? (
          <p className="text-sm font-semibold text-slate-600">
            {existing?.published ? 'Published. Ask the coordinator to reopen these marks if a correction is needed.' : team.status !== 'ACTIVE' ? 'This team is not active yet.' : 'The coordinator has closed marking for this review.'}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-secondary" disabled={busy}>Save draft</button>
            <button type="button" className="btn-primary" disabled={busy || !complete} onClick={e => { if (e.currentTarget.form.reportValidity()) setPublishing(true); }}>Publish to team</button>
          </div>
        )}
      </div>
      {publishing && (
        <Confirm title="Publish marks" message="The team will see these marks. You cannot edit them afterwards unless the coordinator reopens them."
          confirmLabel="Publish" onClose={() => setPublishing(false)} onConfirm={async () => { await save(true); reload(); }} />
      )}
    </form>
  );
}

function Marking({ teams, reload }) {
  const rubrics = useData('/rubrics');
  const active = teams.filter(t => t.status === 'ACTIVE');
  const [teamId, setTeamId] = useState('');
  const [rubricId, setRubricId] = useState('');
  return (
    <Page>
      <PageHeader eyebrow="Assessment" title="Marks" subtitle="Grade each student against the review rubric your coordinator defined." />
      <Loaded state={rubrics}>
        {list => {
          if (!list.length) return <Empty icon="award" title="No review rubrics yet" text="Your coordinator creates these under Reviews & marks." />;
          if (!active.length) return <Empty icon="users" title="No active teams to grade" />;
          const team = active.find(t => t.id === teamId) || active[0];
          const rubric = list.find(r => r.id === rubricId) || list.find(r => r.open) || list[0];
          const existing = team.evaluations.find(e => e.rubricId === rubric.id);
          return (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Team"><select className="input" value={team.id} onChange={e => setTeamId(e.target.value)}>{active.map(t => <option key={t.id} value={t.id}>{t.teamCode} · {teamName(t)}</option>)}</select></Field>
                <Field label="Review"><select className="input" value={rubric.id} onChange={e => setRubricId(e.target.value)}>{list.map(r => <option key={r.id} value={r.id}>{r.name}{r.open ? '' : ' (closed)'}</option>)}</select></Field>
              </div>
              <MarkSheet key={`${team.id}-${rubric.id}-${existing?.updatedAt}`} team={team} rubric={rubric} existing={existing} reload={reload} />
            </>
          );
        }}
      </Loaded>
    </Page>
  );
}

export default function MentorDashboard() {
  const teams = useData('/mentor/teams');
  const pending = useData('/mentor/pending-teams');
  const capacity = useData('/mentor/capacity');
  const list = teams.data || [];

  const reload = () => { teams.reload(); pending.reload(); capacity.reload(); };
  const nav = [
    { to: '/mentor', end: true, label: 'Overview', icon: 'home' },
    { to: '/mentor/approvals', label: 'Team requests', icon: 'shield', badge: pending.data?.length },
    { to: '/mentor/teams', label: 'My teams', icon: 'users' },
    { to: '/mentor/reviews', label: 'Reviews', icon: 'clipboard', badge: reviewQueue(list).length },
    { to: '/mentor/logbook', label: 'Logbooks', icon: 'book', badge: logQueue(list).length },
    { to: '/mentor/marks', label: 'Marks', icon: 'award' },
    { to: '/mentor/announcements', label: 'Announcements', icon: 'megaphone' },
  ];
  const loadingPage = <Page><Loaded state={teams}>{() => null}</Loaded></Page>;
  const ready = teams.data !== null;

  return (
    <Layout navItems={nav}>
      <Routes>
        <Route index element={ready ? <Home teams={list} pending={pending.data || []} capacity={capacity.data} /> : loadingPage} />
        <Route path="approvals" element={<Approvals state={pending} reload={reload} />} />
        <Route path="teams" element={ready ? <Teams teams={list} /> : loadingPage} />
        <Route path="teams/:teamId" element={<TeamDetail backTo="/mentor/teams" canReview />} />
        <Route path="reviews" element={ready ? <Reviews teams={list} reload={reload} /> : loadingPage} />
        <Route path="logbook" element={ready ? <Logbooks teams={list} reload={reload} /> : loadingPage} />
        <Route path="marks" element={ready ? <Marking teams={list} reload={reload} /> : loadingPage} />
        <Route path="announcements" element={<Page><PageHeader eyebrow="Notices" title="Announcements" /><AnnouncementFeed /></Page>} />
        <Route path="*" element={<Navigate to="/mentor" replace />} />
      </Routes>
    </Layout>
  );
}
