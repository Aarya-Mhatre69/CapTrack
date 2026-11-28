// Teams, approvals, mentor accounts and the drag-and-drop allocation board.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import useData from '../../hooks/useData';
import { api } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import Icon from '../../components/Icon';
import { Roster } from '../../components/TeamDetail';
import {
  Avatar, Badge, Bar, Confirm, Credentials, Empty, Field, Loaded, Modal, Page, PageHeader, Segmented, TeamStatus, useAction,
} from '../../components/ui';

export function Activate({ onChange }) {
  const state = useData('/coordinator/pending-teams');
  const [rejecting, setRejecting] = useState(null);
  const [busy, run] = useAction();
  const done = () => { state.reload(); onChange(); };
  return (
    <Page>
      <PageHeader eyebrow="Final approval" title="Activate teams" subtitle="These teams have a mentor's approval." />
      <Loaded state={state}>
        {teams => (teams.length ? (
          <div className="space-y-6">
            {teams.map(t => (
              <article key={t.id} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-ink-900">Team {t.teamCode}</h2>
                  <Badge tone="brand">{t.type}</Badge>
                  <span className="text-sm text-slate-500">Approved by {t.mentor?.name} on {fmtDate(t.mentorApprovedAt)}</span>
                </div>
                <Roster team={t} />
                <div className="flex gap-2">
                  <button type="button" className="btn-success" disabled={busy} onClick={async () => { await run(() => api.post(`/coordinator/teams/${t.id}/activate`), 'Team activated'); done(); }}><Icon name="check" />Activate</button>
                  <button type="button" className="btn-danger" disabled={busy} onClick={() => setRejecting(t)}>Reject</button>
                </div>
              </article>
            ))}
          </div>
        ) : <Empty icon="shield" title="No teams are waiting for activation" />)}
      </Loaded>
      {rejecting && (
        <Confirm title={`Reject team ${rejecting.teamCode}`} reasonLabel="What should they change?" reasonRequired confirmLabel="Reject" tone="btn-danger"
          onClose={() => setRejecting(null)} onConfirm={async reason => { await api.post(`/coordinator/teams/${rejecting.id}/reject`, { reason }); done(); }} />
      )}
    </Page>
  );
}

function PasswordReset({ target, path, filename, onClose }) {
  const [result, setResult] = useState(null);
  const [busy, run] = useAction();
  return (
    <Modal title={`Reset password · ${target}`} onClose={onClose}>
      {result ? <Credentials filename={filename} fields={[result.teamCode ? ['Team ID', result.teamCode] : ['Email', result.email], ['New password', result.password]]} /> : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">The current password stops working and every signed-in session ends.</p>
          <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => run(async () => setResult(await api.post(path)))}>Generate new password</button>
        </div>
      )}
    </Modal>
  );
}

function AssignDialog({ team, mentors, onSaved, onClose }) {
  const [mentorId, setMentorId] = useState(team.mentorId || team.requestedMentorId || '');
  const [busy, run] = useAction();
  const submit = async e => {
    e.preventDefault();
    if (await run(() => api.post(`/coordinator/teams/${team.id}/force-assign`, { mentorId: mentorId || null }), 'Mentor updated')) { onSaved(); onClose(); }
  };
  return (
    <Modal title={`Assign mentor · ${team.teamCode}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Mentor" hint={team.status === 'PENDING' ? 'The mentor still has to accept this team.' : undefined}>
          <select className="input" value={mentorId} onChange={e => setMentorId(e.target.value)}>
            {team.status !== 'ACTIVE' && <option value="">No mentor</option>}
            {team.status === 'ACTIVE' && !mentorId && <option value="">Select a mentor</option>}
            {mentors.filter(m => m.approved && !m.disabled).map(m => <option key={m.id} value={m.id}>{m.name} ({m.assignedTeams}/{m.maxTeams})</option>)}
          </select>
        </Field>
        <button type="submit" className="btn-primary w-full" disabled={busy}>Save</button>
      </form>
    </Modal>
  );
}

export function Teams({ onChange }) {
  const state = useData('/coordinator/teams');
  const mentors = useData('/coordinator/mentors');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [dialog, setDialog] = useState(null);
  const done = () => { state.reload(); mentors.reload(); onChange(); };

  return (
    <Page wide>
      <PageHeader eyebrow="Directory" title="All teams">
        <input className="input w-64" aria-label="Search teams" placeholder="Search ID, student, project…" value={search} onChange={e => setSearch(e.target.value)} />
      </PageHeader>
      <Loaded state={state}>
        {teams => {
          const q = search.trim().toLowerCase();
          const visible = teams.filter(t => (status === 'ALL' || t.status === status)
            && [t.teamCode, t.projectTitle, t.mentor?.name, t.leaderName, t.rollNumber, ...t.members.flatMap(m => [m.name, m.rollNumber])]
              .some(v => String(v || '').toLowerCase().includes(q)));
          const count = s => teams.filter(t => t.status === s).length;
          return (
            <>
              <Segmented label="Filter by status" value={status} onChange={setStatus} options={[
                ['ALL', 'All', teams.length], ['ACTIVE', 'Active', count('ACTIVE')], ['MENTOR_APPROVED', 'Mentor approved', count('MENTOR_APPROVED')],
                ['PENDING', 'Awaiting mentor', count('PENDING')], ['REJECTED', 'Rejected', count('REJECTED')],
              ]} />
              {visible.length ? (
                <div className="card overflow-x-auto">
                  <table className="table w-full">
                    <thead><tr><th>Team</th><th>Project</th><th>Mentor</th><th>Status</th><th>Milestones</th><th><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>
                      {visible.map(t => (
                        <tr key={t.id}>
                          <td><Link to={`/coordinator/teams/${t.id}`} className="link font-mono">{t.teamCode}</Link><span className="block text-xs text-slate-500">{t.leaderName}</span></td>
                          <td className="max-w-64"><span className="line-clamp-2">{t.projectTitle || '—'}</span></td>
                          <td>{t.mentor?.name || (t.requestedMentor ? <span className="text-slate-500">Requested {t.requestedMentor.name}</span> : '—')}</td>
                          <td><TeamStatus status={t.status} /></td>
                          <td className="tabular-nums">{t.milestoneCounts.approved}/{t.milestoneCounts.total}</td>
                          <td>
                            <div className="flex justify-end gap-1">
                              <Link to={`/coordinator/teams/${t.id}`} className="btn-secondary btn-sm">Open</Link>
                              {t.status !== 'REJECTED' && <button type="button" className="btn-icon" title="Assign mentor" aria-label={`Assign mentor to ${t.teamCode}`} onClick={() => setDialog({ type: 'assign', team: t })}><Icon name="shuffle" /></button>}
                              <button type="button" className="btn-icon" title="Reset password" aria-label={`Reset password for ${t.teamCode}`} onClick={() => setDialog({ type: 'password', team: t })}><Icon name="key" /></button>
                              {t.status === 'ACTIVE' && <button type="button" className="btn-icon hover:text-red-700" title="Revoke activation" aria-label={`Revoke ${t.teamCode}`} onClick={() => setDialog({ type: 'revoke', team: t })}><Icon name="alert" /></button>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <Empty icon="search" title="No matching teams" />}
            </>
          );
        }}
      </Loaded>
      {dialog?.type === 'assign' && <AssignDialog team={dialog.team} mentors={mentors.data || []} onSaved={done} onClose={() => setDialog(null)} />}
      {dialog?.type === 'password' && <PasswordReset target={dialog.team.teamCode} path={`/coordinator/teams/${dialog.team.id}/reset-password`} filename={`captrack_${dialog.team.teamCode}.txt`} onClose={() => setDialog(null)} />}
      {dialog?.type === 'revoke' && (
        <Confirm title={`Revoke team ${dialog.team.teamCode}`} message="The team loses workspace access until it is approved and activated again. Its work is kept."
          reasonLabel="Reason (the team will see it)" reasonRequired confirmLabel="Revoke" tone="btn-danger" onClose={() => setDialog(null)}
          onConfirm={async reason => { await api.post(`/coordinator/teams/${dialog.team.id}/revoke`, { reason }); done(); }} />
      )}
    </Page>
  );
}

// ─── Allocation board ───────────────────────────────────────────────────────
export function Allocation({ onChange }) {
  const teams = useData('/coordinator/teams');
  const mentors = useData('/coordinator/mentors');
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const [busy, run] = useAction();

  const assign = async (team, mentorId) => {
    const current = team.mentorId || team.requestedMentorId || '';
    if (current === mentorId) return;
    await run(() => api.post(`/coordinator/teams/${team.id}/force-assign`, { mentorId: mentorId || null }),
      team.status === 'PENDING' && mentorId ? `Request for ${team.teamCode} sent to the mentor` : `${team.teamCode} moved`);
    teams.reload();
    mentors.reload();
    onChange();
  };

  return (
    <Page wide>
      <PageHeader eyebrow="Allocation" title="Mentor allocation board" subtitle="Drag a team onto a mentor, or use the menu on its card. Teams still awaiting approval go to the mentor's request queue." />
      <Loaded state={teams}>
        {list => (
          <Loaded state={mentors}>
            {all => {
              const available = all.filter(m => m.approved && !m.disabled);
              const open = list.filter(t => t.status !== 'REJECTED');
              const columnOf = t => t.mentorId || t.requestedMentorId || '';
              const columns = [{ id: '', name: 'Unassigned' }, ...available];
              return (
                <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {columns.map(column => {
                    const cards = open.filter(t => columnOf(t) === column.id);
                    const supervising = cards.filter(t => t.status !== 'PENDING').length;
                    const full = column.id && cards.length >= column.maxTeams;
                    return (
                      <section key={column.id || 'none'} aria-label={column.name}
                        onDragOver={e => { if (drag) { e.preventDefault(); setOver(column.id); } }}
                        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(null); }}
                        onDrop={e => { e.preventDefault(); if (drag) assign(drag, column.id); setDrag(null); setOver(null); }}
                        className={`rounded-2xl border-2 p-3 transition-colors ${over === column.id ? 'border-dashed border-brand-500 bg-brand-100/60' : column.id ? 'border-transparent bg-slate-200/50' : 'border-dashed border-slate-300 bg-white/60'}`}>
                        <div className="mb-3 px-1">
                          <div className="flex items-center gap-2">
                            {column.id && <Avatar name={column.name} className="h-8 w-8 text-[11px]" />}
                            <h2 className="min-w-0 flex-1 truncate text-sm font-bold text-ink-900">{column.name}</h2>
                            {column.id ? <Badge tone={full ? 'amber' : 'brand'}>{cards.length}/{column.maxTeams}{full ? ' full' : ''}</Badge> : <Badge>{cards.length}</Badge>}
                          </div>
                          {column.id && <><p className="my-1 truncate text-xs text-slate-500">{column.expertise || column.department || 'No expertise listed'}</p><Bar value={cards.length} max={column.maxTeams} label={`${supervising} supervised, ${cards.length - supervising} requested`} /></>}
                        </div>
                        <ul className="min-h-24 space-y-2">
                          {cards.map(t => (
                            <li key={t.id} draggable={!busy}
                              onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.id); setDrag(t); }}
                              onDragEnd={() => { setDrag(null); setOver(null); }}
                              className={`card cursor-grab p-3 hover:border-brand-300 active:cursor-grabbing ${drag?.id === t.id ? 'opacity-50' : ''}`}>
                              <div className="flex items-start gap-2">
                                <Icon name="grip" className="mt-0.5 h-4 w-4 text-slate-400" />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-semibold">{t.projectTitle || `${t.leaderName}'s team`}</p>
                                  <p className="text-xs text-slate-500">{t.teamCode} · {t.leader.department || t.leaderName}</p>
                                </div>
                              </div>
                              <div className="mt-2 flex items-center justify-between gap-2">
                                <TeamStatus status={t.status} />
                                <select aria-label={`Mentor for team ${t.teamCode}`} value={column.id} disabled={busy} onChange={e => assign(t, e.target.value)}
                                  className="w-24 rounded-lg border-0 bg-slate-50 py-1 pl-2 text-xs font-medium text-slate-600">
                                  <option value="">Unassigned</option>
                                  {available.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                                </select>
                              </div>
                            </li>
                          ))}
                          {!cards.length && <li className="py-6 text-center text-xs font-medium text-slate-500">Drop a team here</li>}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              );
            }}
          </Loaded>
        )}
      </Loaded>
    </Page>
  );
}

export function Mentors({ onChange }) {
  const state = useData('/coordinator/mentors');
  const [resetting, setResetting] = useState(null);
  const [disabling, setDisabling] = useState(null);
  const [busy, run] = useAction();
  const update = async (id, body, message) => {
    await run(() => api.put(`/coordinator/mentors/${id}`, body), message);
    state.reload();
    onChange();
  };

  return (
    <Page wide>
      <PageHeader eyebrow="Faculty" title="Mentors" subtitle="New mentor accounts cannot sign in until you approve them." />
      <Loaded state={state}>
        {mentors => (mentors.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[...mentors].sort((a, b) => a.approved - b.approved).map(m => (
              <article key={m.id} className={`card space-y-3 p-5 ${!m.approved ? 'border-amber-300 bg-amber-50/50' : ''}`}>
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} className="h-11 w-11 text-sm" />
                  <div className="min-w-0 flex-1"><h2 className="truncate font-bold text-ink-900">{m.name}</h2><p className="truncate text-sm text-slate-500">{m.email}</p></div>
                  {!m.approved && <Badge tone="amber">Needs approval</Badge>}
                  {m.disabled && <Badge tone="red">Disabled</Badge>}
                </div>
                <p className="text-sm text-slate-600">{[m.department, m.expertise].filter(Boolean).join(' · ') || 'No details'}</p>
                {m.approved ? (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="flex-1"><p className="mb-1 text-xs font-semibold text-slate-500">{m.assignedTeams} of {m.maxTeams} teams</p><Bar value={m.assignedTeams} max={m.maxTeams} /></div>
                      <label className="text-xs font-semibold text-slate-500">Limit
                        <input type="number" min={0} max={100} className="input ml-2 inline-block w-16 py-1" defaultValue={m.maxTeams} key={m.maxTeams}
                          onBlur={e => { const n = Number(e.target.value); if (e.target.value !== '' && n !== m.maxTeams) update(m.id, { maxTeams: n }, 'Limit updated'); }} />
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" className="btn-secondary btn-sm" onClick={() => setResetting(m)}><Icon name="key" />Reset password</button>
                      {m.disabled
                        ? <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={() => update(m.id, { disabled: false }, 'Account enabled')}>Enable</button>
                        : <button type="button" className="btn-danger btn-sm" onClick={() => setDisabling(m)}>Disable</button>}
                    </div>
                  </>
                ) : (
                  <div>
                    <p className="mb-2 text-xs text-slate-600">Confirm this is a real faculty member before approving: mentors can see student records.</p>
                    <button type="button" className="btn-success btn-sm" disabled={busy} onClick={() => update(m.id, { approved: true }, 'Mentor approved')}><Icon name="check" />Approve account</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : <Empty icon="user" title="No mentors have registered yet" />)}
      </Loaded>
      {resetting && <PasswordReset target={resetting.name} path={`/coordinator/mentors/${resetting.id}/reset-password`} filename="captrack_mentor.txt" onClose={() => setResetting(null)} />}
      {disabling && (
        <Confirm title={`Disable ${disabling.name}`} message={`They are signed out immediately.${disabling.assignedTeams ? ` Reassign their ${disabling.assignedTeams} team(s) on the allocation board.` : ''}`}
          confirmLabel="Disable account" tone="btn-danger" onClose={() => setDisabling(null)}
          onConfirm={async () => { await api.put(`/coordinator/mentors/${disabling.id}`, { disabled: true }); state.reload(); onChange(); }} />
      )}
    </Page>
  );
}
