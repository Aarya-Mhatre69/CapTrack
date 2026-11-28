// Records of project work, shared by every role: submissions, discussion, reviews, logbook, marks, announcements.
import React, { useState } from 'react';
import { api } from '../lib/api';
import { fmtDate, fmtDateTime, maxMarks, timeAgo, total } from '../lib/format';
import useData from '../hooks/useData';
import Icon from './Icon';
import { Avatar, Badge, Empty, Field, Loaded, ReviewBadge, StatusBadge, useAction } from './ui';

export function Comments({ submissionId }) {
  const [open, setOpen] = useState(false);
  const state = useData(open ? `/submissions/${submissionId}/comments` : null);
  const [body, setBody] = useState('');
  const [busy, run] = useAction();

  const post = async e => {
    e.preventDefault();
    if (!body.trim()) return;
    await run(async () => {
      const created = await api.post(`/submissions/${submissionId}/comments`, { body: body.trim() });
      state.setData(list => [...(list || []), created]);
      setBody('');
    });
  };

  return (
    <div className="border-t border-slate-100 pt-3">
      <button type="button" className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-brand-700" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="chat" />{open ? 'Hide discussion' : 'Discussion'}
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <Loaded state={state} rows={1}>
            {list => (list.length ? (
              <ul className="max-h-64 space-y-3 overflow-y-auto pr-1">
                {list.map(c => (
                  <li key={c.id} className="flex gap-2.5">
                    <Avatar name={c.authorName} className="h-7 w-7 text-[10px]" />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-slate-800">{c.authorName}</span>
                        <Badge tone={c.authorType === 'mentor' ? 'green' : c.authorType === 'coordinator' ? 'brand' : 'slate'}>{c.authorType}</Badge>
                        <span className="text-slate-400">{timeAgo(c.createdAt)}</span>
                      </p>
                      <p className="well mt-1 whitespace-pre-wrap break-words px-3 py-2 text-sm">{c.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="py-2 text-center text-sm text-slate-500">No comments yet.</p>)}
          </Loaded>
          <form onSubmit={post} className="flex gap-2">
            <input className="input" aria-label="Write a comment" placeholder="Write a comment…" maxLength={2000} value={body} onChange={e => setBody(e.target.value)} />
            <button type="submit" className="btn-primary" disabled={busy || !body.trim()}>Send</button>
          </form>
        </div>
      )}
    </div>
  );
}

export function ReviewForm({ target, onDone, onCancel }) {
  const [comment, setComment] = useState('');
  const [busy, run] = useAction();
  const send = async (approved, message) => {
    if (await run(() => api.post('/mentor/reviews', { ...target, comment: comment.trim(), approved }), message)) onDone();
  };
  const disabled = busy || !comment.trim();
  return (
    <div className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/60 p-4">
      <Field label="Your feedback">
        <textarea className="input" rows={3} maxLength={3000} autoFocus value={comment} onChange={e => setComment(e.target.value)} placeholder="Say what works and what needs to change" />
      </Field>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-success" disabled={disabled} onClick={() => send(true, 'Approved')}><Icon name="check" />Approve</button>
        <button type="button" className="btn-danger" disabled={disabled} onClick={() => send(false, 'Changes requested')}>Request changes</button>
        <button type="button" className="btn-secondary" disabled={disabled} onClick={() => send(null, 'Comment posted')}>Comment only</button>
        {onCancel && <button type="button" className="btn ml-auto text-slate-600" onClick={onCancel}>Cancel</button>}
      </div>
    </div>
  );
}

export function FileButtons({ submission }) {
  const [, run] = useAction();
  if (!submission.files.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {submission.files.map(f => (
        <button key={f.index} type="button" className="btn-secondary btn-sm max-w-full"
          onClick={() => run(() => api.download(`/submissions/${submission.id}/files/${f.index}`, f.filename))}>
          <Icon name="download" /><span className="truncate">{f.filename}</span>
        </button>
      ))}
    </div>
  );
}

export const ReviewList = ({ reviews }) => (reviews.length ? (
  <ul className="space-y-2">
    {reviews.map(r => (
      <li key={r.id} className="well p-3">
        <div className="flex flex-wrap items-center gap-2">
          <ReviewBadge review={r} />
          <span className="text-xs text-slate-500">{r.mentor?.name} · {fmtDateTime(r.createdAt)}</span>
        </div>
        <p className="mt-1.5 whitespace-pre-wrap text-sm">{r.comment}</p>
      </li>
    ))}
  </ul>
) : null);

export function SubmissionCard({ submission, teamLabel, superseded, canReview, onReviewed }) {
  const [reviewing, setReviewing] = useState(false);
  return (
    <article className="card space-y-3 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 font-bold text-ink-900">
            {submission.title}
            <Badge tone="brand">v{submission.version}</Badge>
            {submission.isLate && <Badge tone="red">Late</Badge>}
          </h3>
          <p className="mt-0.5 text-sm text-slate-500">{[teamLabel, submission.milestoneName, fmtDateTime(submission.createdAt)].filter(Boolean).join(' · ')}</p>
        </div>
        {superseded ? <Badge>Replaced by a newer version</Badge> : <ReviewBadge review={submission.reviews[0]} />}
      </div>
      {submission.description && <p className="text-sm text-slate-600">{submission.description}</p>}
      <FileButtons submission={submission} />
      <ReviewList reviews={submission.reviews} />
      {canReview && (reviewing
        ? <ReviewForm target={{ submissionId: submission.id }} onCancel={() => setReviewing(false)} onDone={() => { setReviewing(false); onReviewed(); }} />
        : <button type="button" className={superseded || submission.reviews.length ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'} onClick={() => setReviewing(true)}>{submission.reviews.length ? 'Add another review' : 'Write review'}</button>)}
      <Comments submissionId={submission.id} />
    </article>
  );
}

// True when a newer version of the same milestone's submission exists.
export const isSuperseded = (submission, all) =>
  all.some(x => x.teamId === submission.teamId && x.milestoneId === submission.milestoneId && x.version > submission.version);

export function MilestoneRow({ milestone, children }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink-900">{milestone.title}</p>
        <p className="text-sm text-slate-500">Due {fmtDate(milestone.deadline)}</p>
        {milestone.description && <p className="mt-1 text-sm text-slate-600">{milestone.description}</p>}
      </div>
      <StatusBadge status={milestone.status} />
      {children}
    </div>
  );
}

export function LogEntryCard({ entry, teamLabel, actions }) {
  return (
    <article className="card space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-bold text-ink-900">Week of {fmtDate(entry.weekStart)}</h3>
          {teamLabel && <p className="text-sm text-slate-500">{teamLabel}</p>}
        </div>
        {entry.status === 'SUBMITTED' ? <Badge tone="brand">Awaiting signature</Badge> : <StatusBadge status={entry.status} />}
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {[['Work done', entry.workDone], ['Plan for next week', entry.nextPlan], ['Blockers', entry.blockers]].filter(([, v]) => v).map(([k, v]) => (
          <div key={k}><dt className="text-xs font-bold uppercase tracking-wider text-slate-500">{k}</dt><dd className="mt-0.5 whitespace-pre-wrap text-sm">{v}</dd></div>
        ))}
      </dl>
      {(entry.mentorRemark || entry.status === 'SIGNED') && (
        <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-3 text-sm">
          {entry.mentorRemark && <p>{entry.mentorRemark}</p>}
          <p className="mt-1 text-xs font-semibold text-slate-500">{entry.signedByName} · {fmtDate(entry.signedAt)}</p>
        </div>
      )}
      {actions}
    </article>
  );
}

export function MarksTable({ evaluation, children }) {
  const max = maxMarks(evaluation.criteria);
  return (
    <article className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 p-5 pb-3">
        <div>
          <h3 className="font-bold text-ink-900">{evaluation.rubricName}</h3>
          <p className="text-sm text-slate-500">{evaluation.teamCode && `Team ${evaluation.teamCode} · `}Evaluated by {evaluation.evaluatorName}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={evaluation.published ? 'green' : 'amber'}>{evaluation.published ? 'Published' : 'Draft'}</Badge>
          {children}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="table w-full">
          <thead><tr><th>Student</th>{evaluation.criteria.map(c => <th key={c.name}>{c.name} /{c.maxMarks}</th>)}<th>Total /{max}</th></tr></thead>
          <tbody>
            {evaluation.scores.map(r => (
              <tr key={`${r.rollNumber}${r.name}`}>
                <td className="font-semibold">{r.name}<span className="block text-xs font-normal text-slate-500">{r.rollNumber}</span></td>
                {r.marks.map((m, i) => <td key={evaluation.criteria[i].name} className="tabular-nums">{m}</td>)}
                <td className="text-base font-extrabold tabular-nums text-brand-700">{total(r.marks)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {evaluation.remarks && <p className="border-t border-slate-100 p-5 text-sm text-slate-600">{evaluation.remarks}</p>}
    </article>
  );
}

export function AnnouncementCard({ announcement, children }) {
  return (
    <article className={`card p-5 ${announcement.priority === 'BROADCAST' ? 'border-l-4 border-l-red-500' : announcement.priority === 'HIGH' ? 'border-l-4 border-l-amber-500' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        {announcement.priority === 'BROADCAST' && <Badge tone="red">Broadcast</Badge>}
        {announcement.priority === 'HIGH' && <Badge tone="amber">High priority</Badge>}
        <h3 className="font-bold text-ink-900">{announcement.title}</h3>
        <span className="ml-auto text-xs text-slate-500">{fmtDate(announcement.createdAt)}</span>
        {children}
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{announcement.content}</p>
      {announcement.postedBy && <p className="mt-2 text-xs text-slate-400">Posted by {announcement.postedBy}</p>}
    </article>
  );
}

export function AnnouncementFeed() {
  const state = useData('/announcements');
  return (
    <Loaded state={state}>
      {list => (list.length
        ? <div className="space-y-3">{list.map(a => <AnnouncementCard key={a.id} announcement={a} />)}</div>
        : <Empty icon="megaphone" title="No announcements yet" text="Notices from your coordinator appear here." />)}
    </Loaded>
  );
}
