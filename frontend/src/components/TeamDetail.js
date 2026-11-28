// Everything about one team, used by mentors (who can review) and coordinators (who oversee).
import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useData from '../hooks/useData';
import { api } from '../lib/api';
import Icon from './Icon';
import Kanban from './Kanban';
import { Empty, Loaded, Page, PageHeader, Segmented, TeamStatus, useAction } from './ui';
import { isSuperseded, LogEntryCard, MarksTable, MilestoneRow, ReviewForm, ReviewList, SubmissionCard } from './work';

export const roster = team => [{ ...team.leader, role: 'Leader' }, ...team.members.map(m => ({ ...m, role: 'Member' }))];

export function Roster({ team }) {
  return (
    <div className="card overflow-x-auto">
      <table className="table w-full">
        <thead><tr><th>Name</th><th>Roll number</th><th>CGPI</th><th>Division</th><th>Role</th></tr></thead>
        <tbody>
          {roster(team).map(m => (
            <tr key={`${m.rollNumber}${m.name}`}><td className="font-semibold">{m.name}</td><td className="tabular-nums">{m.rollNumber || '—'}</td><td>{m.cgpi || '—'}</td><td>{m.division || '—'}</td><td>{m.role}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Milestones({ team, canReview, reload }) {
  const [reviewing, setReviewing] = useState(null);
  if (!team.milestones.length) return <Empty icon="flag" title="No milestones set" />;
  return (
    <ul className="space-y-3">
      {team.milestones.map(m => (
        <li key={m.id} className="card space-y-3 p-5">
          <MilestoneRow milestone={m}>
            {canReview && m.status !== 'APPROVED' && <button type="button" className="btn-secondary btn-sm" onClick={() => setReviewing(m.id)}>Review milestone</button>}
          </MilestoneRow>
          <ReviewList reviews={m.reviews} />
          {reviewing === m.id && <ReviewForm target={{ milestoneId: m.id }} onCancel={() => setReviewing(null)} onDone={() => { setReviewing(null); reload(); }} />}
        </li>
      ))}
    </ul>
  );
}

export default function TeamDetail({ backTo, canReview }) {
  const { teamId } = useParams();
  const state = useData(`/teams/${teamId}`);
  const [tab, setTab] = useState('submissions');
  const [, run] = useAction();

  return (
    <Page>
      <Link to={backTo} className="link inline-flex items-center gap-1 text-sm"><Icon name="chevron" className="h-4 w-4 rotate-180" />Back to teams</Link>
      <Loaded state={state}>
        {team => {
          const reviewable = canReview && team.status === 'ACTIVE';
          return (
            <>
              <PageHeader eyebrow={`Team ${team.teamCode}`} title={team.projectTitle || `${team.leaderName}'s team`} subtitle={team.projectDescription || 'No project description yet.'}>
                <TeamStatus status={team.status} />
                <button type="button" className="btn-secondary" onClick={() => run(() => api.download(`/reports/pdf/${team.id}`, `interaction_${team.teamCode}.pdf`))}><Icon name="download" />Interaction sheet</button>
              </PageHeader>
              <p className="text-sm text-slate-500">Mentor: <strong className="text-slate-700">{team.mentor?.name || 'Not assigned'}</strong></p>
              <Segmented label="Team record" value={tab} onChange={setTab} options={[
                ['submissions', 'Submissions', team.submissions.length], ['milestones', 'Milestones', team.milestones.length],
                ['logbook', 'Logbook', team.logbook.length], ['board', 'Task board'], ['marks', 'Marks', team.evaluations.length], ['members', 'Members'],
              ]} />
              {tab === 'members' && <Roster team={team} />}
              {tab === 'milestones' && <Milestones team={team} canReview={reviewable} reload={state.reload} />}
              {tab === 'submissions' && (team.submissions.length
                ? <div className="space-y-3">{team.submissions.map(s => <SubmissionCard key={s.id} submission={s} superseded={isSuperseded(s, team.submissions)} canReview={reviewable} onReviewed={state.reload} />)}</div>
                : <Empty icon="upload" title="No submissions yet" />)}
              {tab === 'logbook' && (team.logbook.length
                ? <div className="space-y-3">{team.logbook.map(e => <LogEntryCard key={e.id} entry={e} />)}</div>
                : <Empty icon="book" title="No logbook entries yet" />)}
              {tab === 'board' && <Kanban path={`/teams/${team.id}/kanban`} />}
              {tab === 'marks' && (team.evaluations.length
                ? <div className="space-y-4">{team.evaluations.map(e => <MarksTable key={e.id} evaluation={e} />)}</div>
                : <Empty icon="award" title="No marks recorded yet" />)}
            </>
          );
        }}
      </Loaded>
    </Page>
  );
}
