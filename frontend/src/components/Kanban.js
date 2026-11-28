import React, { useState } from 'react';
import useData from '../hooks/useData';
import { api } from '../lib/api';
import { daysUntil, fmtDate, istDay } from '../lib/format';
import { useToast } from '../context/ToastContext';
import Icon from './Icon';
import { Avatar, Confirm, Field, Loaded, Modal, PriorityBadge, useAction } from './ui';

export const COLUMNS = [
  { key: 'TODO', label: 'To do', dot: 'bg-slate-400' },
  { key: 'IN_PROGRESS', label: 'In progress', dot: 'bg-brand-600' },
  { key: 'REVIEW', label: 'Review', dot: 'bg-amber-500' },
  { key: 'DONE', label: 'Done', dot: 'bg-emerald-600' },
];

function TaskDialog({ task, members, onSaved, onClose }) {
  const [form, setForm] = useState({
    title: task.title || '', description: task.description || '', priority: task.priority || 'MEDIUM',
    assignedTo: task.assignedTo || '', dueDate: task.dueDate ? istDay(task.dueDate) : '',
  });
  const [busy, run] = useAction();
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));
  const submit = async e => {
    e.preventDefault();
    const done = await run(() => (task.id
      ? api.put(`/student/kanban/${task.id}`, form)
      : api.post('/student/kanban', { ...form, status: task.status })), task.id ? 'Task updated' : 'Task added');
    if (done) { onSaved(); onClose(); }
  };
  const names = [...new Set([...members, form.assignedTo].filter(Boolean))];
  return (
    <Modal title={task.id ? 'Edit task' : 'New task'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title" required><input className="input" autoFocus maxLength={200} value={form.title} onChange={set('title')} /></Field>
        <Field label="Details"><textarea className="input" rows={3} maxLength={1000} value={form.description} onChange={set('description')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Priority">
            <select className="input" value={form.priority} onChange={set('priority')}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select>
          </Field>
          <Field label="Due date"><input type="date" className="input" value={form.dueDate} onChange={set('dueDate')} /></Field>
        </div>
        <Field label="Assigned to">
          <select className="input" value={form.assignedTo} onChange={set('assignedTo')}><option value="">Nobody yet</option>{names.map(n => <option key={n}>{n}</option>)}</select>
        </Field>
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save task'}</button>
      </form>
    </Modal>
  );
}

// Drag a card to another column, or onto a card to place it above. The "Move to" menu does the same
// by keyboard and on touch screens.
export default function Kanban({ path = '/student/kanban', editable, members = [] }) {
  const state = useData(path);
  const toast = useToast();
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const tasks = state.data || [];
  const inColumn = key => tasks.filter(t => t.status === key).sort((a, b) => a.order - b.order);

  const place = async (id, status, beforeId = null) => {
    if (id === beforeId) return;
    const moving = tasks.find(t => t.id === id);
    if (!moving) return;
    const column = inColumn(status).filter(t => t.id !== id);
    const index = beforeId ? column.findIndex(t => t.id === beforeId) : column.length;
    column.splice(index < 0 ? column.length : index, 0, { ...moving, status });
    const ordered = column.map((t, order) => ({ ...t, order }));
    const byId = new Map(ordered.map(t => [t.id, t]));
    state.setData(list => list.map(t => byId.get(t.id) || t));
    try {
      await api.put('/student/kanban/reorder', { status, ids: ordered.map(t => t.id) });
    } catch (err) {
      toast(err.message, 'error');
      state.reload();
    }
  };

  const drop = (e, status, beforeId) => {
    e.preventDefault();
    e.stopPropagation();
    if (drag) place(drag, status, beforeId);
    setDrag(null);
    setOver(null);
  };
  const allow = (e, status) => { if (drag) { e.preventDefault(); setOver(status); } };

  return (
    <Loaded state={state} rows={2}>
      {() => (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map(column => {
              const cards = inColumn(column.key);
              return (
                <section key={column.key} aria-label={column.label}
                  onDragOver={e => allow(e, column.key)} onDrop={e => drop(e, column.key)}
                  onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(null); }}
                  className={`flex min-h-64 flex-col rounded-2xl border-2 p-3 transition-colors ${over === column.key ? 'border-dashed border-brand-500 bg-brand-100/60' : 'border-transparent bg-slate-200/50'}`}>
                  <h3 className="mb-3 flex items-center gap-2 px-1 text-sm font-bold text-ink-900">
                    <span className={`h-2.5 w-2.5 rounded-full ${column.dot}`} />{column.label}
                    <span className="rounded-full bg-white px-2 text-xs text-slate-500">{cards.length}</span>
                    {editable && <button type="button" className="btn-icon ml-auto h-7 w-7" aria-label={`Add a task to ${column.label}`} onClick={() => setEditing({ status: column.key })}><Icon name="plus" /></button>}
                  </h3>
                  <ul className="flex-1 space-y-2">
                    {cards.map(task => {
                      const late = task.dueDate && task.status !== 'DONE' && daysUntil(task.dueDate) < 0;
                      return (
                        <li key={task.id} draggable={editable}
                          onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', task.id); setDrag(task.id); }}
                          onDragEnd={() => { setDrag(null); setOver(null); }}
                          onDragOver={e => allow(e, column.key)} onDrop={e => drop(e, column.key, task.id)}
                          className={`card p-3 transition ${editable ? 'cursor-grab hover:border-brand-300 active:cursor-grabbing' : ''} ${drag === task.id ? 'rotate-1 opacity-50' : ''}`}>
                          <p className="break-words text-sm font-semibold text-slate-800">{task.title}</p>
                          {task.description && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{task.description}</p>}
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <PriorityBadge priority={task.priority} />
                            {task.dueDate && <span className={`flex items-center gap-1 text-xs font-medium ${late ? 'text-red-700' : 'text-slate-500'}`}><Icon name="clock" className="h-3.5 w-3.5" />{fmtDate(task.dueDate, { day: 'numeric', month: 'short' })}{late && ' · late'}</span>}
                            {task.assignedTo && <span className="ml-auto flex items-center gap-1.5 text-xs text-slate-600" title={task.assignedTo}><Avatar name={task.assignedTo} className="h-6 w-6 text-[10px]" /></span>}
                          </div>
                          {editable && (
                            <div className="mt-2 flex items-center gap-1 border-t border-slate-100 pt-2">
                              <select aria-label={`Move "${task.title}" to`} value={task.status} onChange={e => place(task.id, e.target.value)}
                                className="min-w-0 flex-1 rounded-lg border-0 bg-slate-50 py-1 pl-2 text-xs font-medium text-slate-600">
                                {COLUMNS.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                              </select>
                              <button type="button" className="btn-icon h-7 w-7" aria-label={`Edit "${task.title}"`} onClick={() => setEditing(task)}><Icon name="edit" /></button>
                              <button type="button" className="btn-icon h-7 w-7 hover:text-red-700" aria-label={`Delete "${task.title}"`} onClick={() => setRemoving(task)}><Icon name="trash" /></button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {!cards.length && <p className="py-6 text-center text-xs font-medium text-slate-500">{editable ? 'Drop a card here' : 'Nothing here'}</p>}
                </section>
              );
            })}
          </div>
          {editing && <TaskDialog task={editing} members={members} onSaved={state.reload} onClose={() => setEditing(null)} />}
          {removing && (
            <Confirm title="Delete task" message={`“${removing.title}” will be removed.`} confirmLabel="Delete" tone="btn-danger"
              onConfirm={async () => { await api.delete(`/student/kanban/${removing.id}`); state.reload(); }} onClose={() => setRemoving(null)} />
          )}
        </>
      )}
    </Loaded>
  );
}
