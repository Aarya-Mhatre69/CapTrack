// Team details form, used for first registration and for resubmitting a rejected team.
import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Field, Segmented } from './ui';

const blankMember = () => ({ key: Math.random(), name: '', rollNumber: '', cgpi: '', division: '' });

export default function TeamForm({ initial, submitLabel, busy, onSubmit }) {
  const [mentors, setMentors] = useState([]);
  const [form, setForm] = useState(() => ({
    leaderName: initial?.leader.name || '',
    leaderRollNumber: initial?.leader.rollNumber || '',
    leaderCgpi: initial?.leader.cgpi || '',
    leaderDepartment: initial?.leader.department || '',
    leaderDivision: initial?.leader.division || '',
    type: initial?.type || 'Internal',
    requestedMentorId: initial?.requestedMentorId || '',
    members: initial?.members.length
      ? initial.members.map(m => ({ ...blankMember(), name: m.name, rollNumber: m.rollNumber, cgpi: m.cgpi || '', division: m.division }))
      : [blankMember()],
  }));

  useEffect(() => { api.get('/auth/mentors').then(setMentors).catch(() => setMentors([])); }, []);

  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));
  const setMember = (key, field) => e => setForm(f => ({ ...f, members: f.members.map(m => (m.key === key ? { ...m, [field]: e.target.value } : m)) }));

  const submit = e => {
    e.preventDefault();
    const { leaderRollNumber, members, ...rest } = form;
    onSubmit({
      ...rest,
      ...(!initial && { leaderRollNumber: leaderRollNumber.trim() }),
      members: members.filter(m => m.name.trim()).map(({ key, ...m }) => m),
    });
  };

  const cgpi = { type: 'number', step: '0.01', min: 0, max: 10, inputMode: 'decimal' };
  const rollRule = { pattern: '\\d{7}', maxLength: 7, inputMode: 'numeric', title: 'Seven digits' };

  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="eyebrow mb-3">Team leader</legend>
        <Field label="Full name" required><input className="input" minLength={2} maxLength={80} value={form.leaderName} onChange={set('leaderName')} /></Field>
        <Field label="Roll number" required hint={initial ? 'Cannot be changed' : '7 digits'}>
          <input className="input" {...rollRule} disabled={!!initial} value={form.leaderRollNumber} onChange={set('leaderRollNumber')} />
        </Field>
        <Field label="Department" required><input className="input" maxLength={100} value={form.leaderDepartment} onChange={set('leaderDepartment')} placeholder="Computer Engineering" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Division" required><input className="input uppercase" maxLength={2} value={form.leaderDivision} onChange={set('leaderDivision')} /></Field>
          <Field label="CGPI"><input className="input" {...cgpi} value={form.leaderCgpi} onChange={set('leaderCgpi')} /></Field>
        </div>
      </fieldset>

      <fieldset>
        <legend className="eyebrow mb-3">Members (up to 4)</legend>
        <div className="space-y-3">
          {form.members.map((m, i) => (
            <div key={m.key} className="well grid grid-cols-2 gap-2 p-3">
              <input className="input col-span-2" aria-label={`Member ${i + 1} name`} placeholder={`Member ${i + 1} full name`} maxLength={80} value={m.name} onChange={setMember(m.key, 'name')} />
              <input className="input col-span-2" aria-label={`Member ${i + 1} roll number`} placeholder="Roll number" required={!!m.name.trim()} {...rollRule} value={m.rollNumber} onChange={setMember(m.key, 'rollNumber')} />
              <input className="input uppercase" aria-label={`Member ${i + 1} division`} placeholder="Division" maxLength={2} value={m.division} onChange={setMember(m.key, 'division')} />
              <input className="input" aria-label={`Member ${i + 1} CGPI`} placeholder="CGPI" {...cgpi} value={m.cgpi} onChange={setMember(m.key, 'cgpi')} />
              {form.members.length > 1 && <button type="button" className="col-span-2 justify-self-end text-xs font-semibold text-red-700 hover:underline" onClick={() => setForm(f => ({ ...f, members: f.members.filter(x => x.key !== m.key) }))}>Remove member {i + 1}</button>}
            </div>
          ))}
        </div>
        {form.members.length < 4 && <button type="button" className="link mt-3 text-sm" onClick={() => setForm(f => ({ ...f, members: [...f.members, blankMember()] }))}>+ Add member</button>}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="eyebrow mb-3">Project setup</legend>
        <Segmented label="Team type" value={form.type} onChange={type => setForm(f => ({ ...f, type }))} options={[['Internal', 'Internal'], ['External', 'External']]} />
        <Field label="Preferred mentor" required hint="Your request goes to this mentor for approval.">
          <select className="input" value={form.requestedMentorId} onChange={set('requestedMentorId')}>
            <option value="">Select a mentor</option>
            {mentors.map(m => <option key={m.id} value={m.id}>{m.name}{m.expertise ? ` — ${m.expertise}` : ''}</option>)}
          </select>
        </Field>
        {!mentors.length && <p className="text-sm text-amber-800">No mentors are available yet. Ask your coordinator to approve mentor accounts.</p>}
      </fieldset>

      <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : submitLabel}</button>
    </form>
  );
}
