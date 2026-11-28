// Milestones, review rubrics, announcements, phase and the audit trail.
import React, { useEffect, useState } from 'react';
import useData from '../../hooks/useData';
import { api } from '../../lib/api';
import { fmtDate, fmtDateTime, isOverdue, istDay, maxMarks } from '../../lib/format';
import Icon from '../../components/Icon';
import { Badge, Confirm, Empty, Field, Loaded, Modal, Page, PageHeader, SectionTitle, Segmented, StatusBadge, useAction } from '../../components/ui';
import { AnnouncementCard, MarksTable } from '../../components/work';

// ─── Milestones ─────────────────────────────────────────────────────────────
function DeadlineDialog({ milestone, onSaved, onClose }) {
  const [deadline, setDeadline] = useState(istDay(milestone.deadline));
  const [busy, run] = useAction();
  return (
    <Modal title="Change deadline" onClose={onClose}>
      <form className="space-y-4" onSubmit={async e => { e.preventDefault(); if (await run(() => api.put(`/coordinator/milestones/${milestone.id}`, { deadline }), 'Deadline updated')) { onSaved(); onClose(); } }}>
        <p className="text-sm text-slate-600">{milestone.title} · team {milestone.team?.teamCode}</p>
        <Field label="New deadline" required><input type="date" className="input" value={deadline} onChange={e => setDeadline(e.target.value)} /></Field>
        <button type="submit" className="btn-primary w-full" disabled={busy}>Save deadline</button>
      </form>
    </Modal>
  );
}

export function Milestones() {
  const state = useData('/coordinator/milestones');
  const teams = useData('/coordinator/teams');
  const [form, setForm] = useState({ title: '', description: '', deadline: '', target: 'all' });
  const [busy, run] = useAction();
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [search, setSearch] = useState('');
  const active = (teams.data || []).filter(t => t.status === 'ACTIVE');
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));

  const create = async e => {
    e.preventDefault();
    const { target, ...body } = form;
    const teamIds = target === 'all' ? active.map(t => t.id) : [target];
    if (await run(() => api.post('/coordinator/milestones', { ...body, teamIds }), `Milestone set for ${teamIds.length} team(s)`)) {
      setForm({ title: '', description: '', deadline: '', target: 'all' });
      state.reload();
    }
  };

  return (
    <Page wide>
      <PageHeader eyebrow="Schedule" title="Milestones" />
      {active.length ? (
        <form onSubmit={create} className="card space-y-4 p-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Title" required><input className="input" minLength={2} maxLength={200} value={form.title} onChange={set('title')} placeholder="Synopsis submission" /></Field>
            <Field label="Deadline" required hint="Open until 11:59 pm IST"><input type="date" className="input" min={istDay()} value={form.deadline} onChange={set('deadline')} /></Field>
            <Field label="For">
              <select className="input" value={form.target} onChange={set('target')}>
                <option value="all">All {active.length} active teams</option>
                {active.map(t => <option key={t.id} value={t.id}>{t.teamCode} · {t.leaderName}</option>)}
              </select>
            </Field>
          </div>
          <Field label="What to submit"><textarea className="input" rows={2} maxLength={2000} value={form.description} onChange={set('description')} /></Field>
          <button type="submit" className="btn-primary" disabled={busy}><Icon name="plus" />Set milestone</button>
        </form>
      ) : <Empty icon="flag" title="Activate a team first" text="Milestones can only be set for active teams." />}
      <Loaded state={state}>
        {list => {
          const visible = list.filter(m => `${m.title} ${m.team?.teamCode} ${m.team?.mentorName}`.toLowerCase().includes(search.toLowerCase()));
          return list.length ? (
            <>
              <input className="input max-w-xs" aria-label="Search milestones" placeholder="Search title, team or mentor…" value={search} onChange={e => setSearch(e.target.value)} />
              <div className="card overflow-x-auto">
                <table className="table w-full">
                  <thead><tr><th>Milestone</th><th>Team</th><th>Mentor</th><th>Deadline</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {visible.map(m => (
                      <tr key={m.id}>
                        <td className="font-semibold">{m.title}</td>
                        <td className="font-mono">{m.team?.teamCode}</td>
                        <td>{m.team?.mentorName || '—'}</td>
                        <td className="whitespace-nowrap">{fmtDate(m.deadline)}{isOverdue(m) && <span className="ml-2"><Badge tone="red">Overdue</Badge></span>}</td>
                        <td><StatusBadge status={m.status} /></td>
                        <td>
                          <div className="flex justify-end gap-1">
                            <button type="button" className="btn-icon" aria-label={`Change deadline of ${m.title} for ${m.team?.teamCode}`} title="Change deadline" onClick={() => setEditing(m)}><Icon name="calendar" /></button>
                            <button type="button" className="btn-icon hover:text-red-700" aria-label={`Delete ${m.title} for ${m.team?.teamCode}`} title="Delete" onClick={() => setRemoving(m)}><Icon name="trash" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : <Empty icon="flag" title="No milestones yet" />;
        }}
      </Loaded>
      {editing && <DeadlineDialog milestone={editing} onSaved={state.reload} onClose={() => setEditing(null)} />}
      {removing && (
        <Confirm title="Delete milestone" message={`“${removing.title}” for team ${removing.team?.teamCode} will be removed. Milestones with submissions or feedback cannot be deleted.`}
          confirmLabel="Delete" tone="btn-danger" onClose={() => setRemoving(null)}
          onConfirm={async () => { await api.delete(`/coordinator/milestones/${removing.id}`); state.reload(); }} />
      )}
    </Page>
  );
}

// ─── Review rubrics and results ─────────────────────────────────────────────
const blankCriterion = () => ({ key: Math.random(), name: '', maxMarks: 10 });

function RubricBuilder({ onSaved }) {
  const [name, setName] = useState('');
  const [criteria, setCriteria] = useState([blankCriterion()]);
  const [drag, setDrag] = useState(null);
  const [busy, run] = useAction();
  const set = (key, field, value) => setCriteria(list => list.map(c => (c.key === key ? { ...c, [field]: value } : c)));
  const reorder = (from, to) => setCriteria(list => {
    if (to < 0 || to >= list.length) return list;
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  });
  const submit = async e => {
    e.preventDefault();
    const body = { name, criteria: criteria.map(c => ({ name: c.name, maxMarks: Number(c.maxMarks) })) };
    if (await run(() => api.post('/coordinator/rubrics', body), 'Review created. Mentors can now mark it.')) {
      setName('');
      setCriteria([blankCriterion()]);
      onSaved();
    }
  };
  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <Field label="Review name" required><input className="input" minLength={2} maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Review 2 – Implementation" /></Field>
      <fieldset className="space-y-2">
        <legend className="label">Criteria <span className="font-normal text-slate-500">(drag the handle, or use the arrows, to reorder)</span></legend>
        {criteria.map((c, i) => (
          <div key={c.key} onDragOver={e => { if (drag !== null) e.preventDefault(); }} onDrop={e => { e.preventDefault(); if (drag !== null) reorder(drag, i); setDrag(null); }}
            className={`well flex items-center gap-2 p-2 ${drag === i ? 'opacity-50' : ''}`}>
            <span draggable onDragStart={e => { e.dataTransfer.setData('text/plain', String(i)); setDrag(i); }} onDragEnd={() => setDrag(null)} className="cursor-grab px-1 text-slate-400" aria-hidden="true"><Icon name="grip" /></span>
            <input className="input flex-1" required maxLength={100} aria-label={`Criterion ${i + 1} name`} placeholder="Criterion" value={c.name} onChange={e => set(c.key, 'name', e.target.value)} />
            <input type="number" className="input w-20" required min={1} max={100} aria-label={`Criterion ${i + 1} maximum marks`} value={c.maxMarks} onChange={e => set(c.key, 'maxMarks', e.target.value)} />
            <button type="button" className="btn-icon" aria-label={`Move criterion ${i + 1} up`} disabled={!i} onClick={() => reorder(i, i - 1)}><Icon name="chevron" className="h-4 w-4 -rotate-90" /></button>
            <button type="button" className="btn-icon" aria-label={`Move criterion ${i + 1} down`} disabled={i === criteria.length - 1} onClick={() => reorder(i, i + 1)}><Icon name="chevron" className="h-4 w-4 rotate-90" /></button>
            <button type="button" className="btn-icon" aria-label={`Remove criterion ${i + 1}`} disabled={criteria.length === 1} onClick={() => setCriteria(list => list.filter(x => x.key !== c.key))}><Icon name="trash" /></button>
          </div>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-secondary" disabled={criteria.length >= 12} onClick={() => setCriteria(list => [...list, blankCriterion()])}><Icon name="plus" />Add criterion</button>
        <span className="text-sm font-bold text-ink-900">Total: {criteria.reduce((a, c) => a + (Number(c.maxMarks) || 0), 0)} marks</span>
        <button type="submit" className="btn-primary ml-auto" disabled={busy}>Create review</button>
      </div>
    </form>
  );
}

export function ReviewsAndMarks() {
  const rubrics = useData('/rubrics');
  const evaluations = useData('/coordinator/evaluations');
  const [tab, setTab] = useState('rubrics');
  const [reopening, setReopening] = useState(null);
  const [busy, run] = useAction();
  const toggle = async r => {
    await run(() => api.put(`/coordinator/rubrics/${r.id}`, { name: r.name, criteria: r.criteria, open: !r.open }), r.open ? 'Marking closed' : 'Marking reopened');
    rubrics.reload();
  };
  return (
    <Page wide>
      <PageHeader eyebrow="Assessment" title="Reviews & marks" subtitle="Define each review's rubric. Mentors grade every student, and the Excel report exports the marks." />
      <Segmented label="View" value={tab} onChange={setTab} options={[['rubrics', 'Review rubrics', rubrics.data?.length], ['results', 'Results', evaluations.data?.length]]} />
      {tab === 'rubrics' && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <RubricBuilder onSaved={rubrics.reload} />
          <Loaded state={rubrics}>
            {list => (list.length ? (
              <div className="space-y-3">
                {list.map(r => (
                  <article key={r.id} className="card p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold text-ink-900">{r.name}</h2>
                      <Badge tone={r.open ? 'green' : 'slate'}>{r.open ? 'Marking open' : 'Closed'}</Badge>
                      <span className="ml-auto text-sm font-bold">{maxMarks(r.criteria)} marks</span>
                    </div>
                    <ul className="mt-3 space-y-1 text-sm text-slate-600">{r.criteria.map(c => <li key={c.name} className="flex justify-between"><span>{c.name}</span><span className="tabular-nums">{c.maxMarks}</span></li>)}</ul>
                    <div className="mt-3 flex gap-2">
                      <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={() => toggle(r)}>{r.open ? 'Close marking' : 'Open marking'}</button>
                      <button type="button" className="btn-danger btn-sm" disabled={busy} onClick={async () => { await run(() => api.delete(`/coordinator/rubrics/${r.id}`), 'Review deleted'); rubrics.reload(); }}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            ) : <Empty icon="award" title="No review rubrics yet" />)}
          </Loaded>
        </div>
      )}
      {tab === 'results' && (
        <Loaded state={evaluations}>
          {list => (list.length ? (
            <div className="space-y-4">
              {list.map(e => (
                <MarksTable key={e.id} evaluation={e}>
                  {e.published && <button type="button" className="btn-secondary btn-sm" onClick={() => setReopening(e)}>Reopen</button>}
                </MarksTable>
              ))}
            </div>
          ) : <Empty icon="award" title="No marks recorded yet" />)}
        </Loaded>
      )}
      {reopening && (
        <Confirm title="Reopen marks" message={`${reopening.rubricName} for team ${reopening.teamCode} will be hidden from the team until the mentor publishes again.`} confirmLabel="Reopen"
          onClose={() => setReopening(null)} onConfirm={async () => { await api.post(`/coordinator/evaluations/${reopening.id}/reopen`); evaluations.reload(); }} />
      )}
    </Page>
  );
}

// ─── Announcements ──────────────────────────────────────────────────────────
export function Announcements() {
  const state = useData('/announcements');
  const [form, setForm] = useState({ title: '', content: '', priority: 'NORMAL' });
  const [removing, setRemoving] = useState(null);
  const [busy, run] = useAction();
  const create = async e => {
    e.preventDefault();
    if (await run(() => api.post('/coordinator/announcements', form), 'Announcement posted')) {
      setForm({ title: '', content: '', priority: 'NORMAL' });
      state.reload();
    }
  };
  return (
    <Page>
      <PageHeader eyebrow="Notices" title="Announcements" subtitle="Visible to every team and mentor." />
      <form onSubmit={create} className="card space-y-4 p-6">
        <Field label="Title" required><input className="input" minLength={2} maxLength={200} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></Field>
        <Field label="Message" required><textarea className="input" rows={4} maxLength={5000} value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} /></Field>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented label="Priority" value={form.priority} onChange={priority => setForm(f => ({ ...f, priority }))} options={[['NORMAL', 'Normal'], ['HIGH', 'High'], ['BROADCAST', 'Broadcast']]} />
          <button type="submit" className="btn-primary ml-auto" disabled={busy}>Post</button>
        </div>
      </form>
      <Loaded state={state}>
        {list => (
          <div className="space-y-3">
            {list.map(a => (
              <AnnouncementCard key={a.id} announcement={a}>
                <button type="button" className="btn-icon h-7 w-7 hover:text-red-700" aria-label={`Delete ${a.title}`} onClick={() => setRemoving(a)}><Icon name="trash" /></button>
              </AnnouncementCard>
            ))}
          </div>
        )}
      </Loaded>
      {removing && (
        <Confirm title="Delete announcement" message={`“${removing.title}” will disappear for everyone.`} confirmLabel="Delete" tone="btn-danger"
          onClose={() => setRemoving(null)} onConfirm={async () => { await api.delete(`/coordinator/announcements/${removing.id}`); state.reload(); }} />
      )}
    </Page>
  );
}

// ─── Phase control ──────────────────────────────────────────────────────────
export function Phase() {
  const state = useData('/phase');
  const [next, setNext] = useState(null);
  return (
    <Page>
      <PageHeader eyebrow="Programme" title="Phase control" subtitle="The current phase is shown to every student, mentor and coordinator. It does not change anyone's permissions." />
      <Loaded state={state}>
        {config => (
          <ol className="grid gap-4 sm:grid-cols-2">
            {config.phases.map(p => {
              const current = p.number === config.currentPhase;
              return (
                <li key={p.number}>
                  <button type="button" disabled={current} aria-current={current || undefined} onClick={() => setNext(p)}
                    className={`h-full w-full p-6 text-left ${current ? 'hero' : 'card-hover'}`}>
                    <span className="relative block">
                      <span className={`text-xs font-bold uppercase tracking-widest ${current ? 'text-blue-100' : 'text-slate-500'}`}>{current ? 'Current phase' : `Step ${p.number + 1}`}</span>
                      <span className="mt-2 block text-lg font-extrabold">{p.name}</span>
                      <span className={`mt-1 block text-sm ${current ? 'text-blue-100' : 'text-slate-500'}`}>{p.description}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </Loaded>
      {next && (
        <Confirm title="Change phase" message={`Everyone will see “${next.name}” as the current phase.`} confirmLabel="Change phase" onClose={() => setNext(null)}
          onConfirm={async () => { await api.put('/coordinator/phase', { currentPhase: next.number }); state.reload(); window.dispatchEvent(new Event('captrack:phase')); }} />
      )}
    </Page>
  );
}

// ─── Audit log ──────────────────────────────────────────────────────────────
export function Audit() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const state = useData(`/coordinator/audit-log?page=${page}&limit=50&q=${encodeURIComponent(query)}`);
  const tone = action => (/REJECT|DELETE|REVOKE|RETURN/.test(action) ? 'red' : /APPROVE|ACTIVATE|SIGN|PUBLISH/.test(action) ? 'green' : 'brand');
  return (
    <Page wide>
      <PageHeader eyebrow="Accountability" title="Audit log">
        <input className="input w-64" aria-label="Search the audit log" placeholder="Search action, person, target…" value={search} onChange={e => setSearch(e.target.value)} />
      </PageHeader>
      <Loaded state={state} rows={5}>
        {({ data, total, totalPages }) => (data.length ? (
          <>
            <SectionTitle title={`${total} entries`} />
            <div className="card overflow-x-auto">
              <table className="table w-full">
                <thead><tr><th>Action</th><th>By</th><th>Target</th><th>Details</th><th>When</th></tr></thead>
                <tbody>
                  {data.map(l => (
                    <tr key={l.id}>
                      <td><Badge tone={tone(l.action)}>{l.action.replace(/_/g, ' ').toLowerCase()}</Badge></td>
                      <td className="font-semibold">{l.performedByName}</td>
                      <td>{l.targetName || '—'}</td>
                      <td className="max-w-md break-words text-slate-500">{l.details || '—'}</td>
                      <td className="whitespace-nowrap text-slate-500">{fmtDateTime(l.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="Audit log pages" className="flex items-center justify-between text-sm">
              <button type="button" className="btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span className="text-slate-500">Page {page} of {totalPages}</span>
              <button type="button" className="btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
            </nav>
          </>
        ) : <Empty icon="list" title="No matching entries" />)}
      </Loaded>
    </Page>
  );
}
