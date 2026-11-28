import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Logo } from '../components/Layout';
import { Avatar } from '../components/ui';

const TEAM_MEMBERS = [
  { name: 'Allen', role: 'Team Leader', team: 'Team 1' },
  { name: 'Aarya', role: 'Member', team: 'Team 1' },
  { name: 'Melissa', role: 'Member', team: 'Team 1' },
  { name: 'Riya', role: 'Team Leader', team: 'Team 2' },
  { name: 'Pratiksha', role: 'Member', team: 'Team 2' },
  { name: 'Sandra', role: 'Member', team: 'Team 2' },
];

const GUIDES = [
  { name: 'Mrs. Chetana', title: 'Mentor' },
  { name: 'Mrs. Nupur', title: 'Mentor' },
  { name: 'Dr. Smitha Dange', title: 'Project Coordinator' },
];

const FEATURES = [
  ['users', 'Student teams', 'Register, plan on a task board, submit versioned PDFs and keep a weekly logbook.'],
  ['clipboard', 'Mentor reviews', 'Approve teams, review submissions, sign logbooks and grade against rubrics.'],
  ['chart', 'Coordinator oversight', 'Allocate mentors, spot teams at risk, run reviews and export reports.'],
];

const TECH = ['React', 'Node.js', 'Express', 'MongoDB', 'Tailwind CSS', 'Recharts', 'PDFKit', 'ExcelJS'];

const Section = ({ title, children }) => (
  <section><p className="eyebrow mb-4">{title}</p>{children}</section>
);

const Person = ({ name, line }) => (
  <div className="card-hover flex items-center gap-4 p-4">
    <Avatar name={name} className="h-12 w-12 text-sm" />
    <div className="min-w-0"><p className="truncate font-bold text-ink-900">{name}</p><p className="text-sm text-slate-500">{line}</p></div>
  </div>
);

export default function AboutPage() {
  return (
    <div className="grid-paper min-h-screen">
      <nav className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200/70 bg-white/75 px-5 py-3 backdrop-blur sm:px-8">
        <Logo />
        <Link to="/login" className="btn-secondary btn-sm"><Icon name="chevron" className="h-4 w-4 rotate-180" />Back</Link>
      </nav>
      <main className="mx-auto max-w-5xl space-y-12 px-5 py-10">
        <header className="hero p-8 sm:p-12">
          <div className="relative max-w-2xl">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">About CapTrack</h1>
            <p className="mt-4 text-blue-100">A capstone project monitoring system built for Fr. CRIT. It keeps team approvals, submissions, mentor interactions and assessment in one record.</p>
          </div>
        </header>
        <Section title="What it does">
          <div className="grid gap-4 md:grid-cols-3">
            {FEATURES.map(([icon, title, text]) => (
              <div key={title} className="card-hover p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white"><Icon name={icon} className="h-5 w-5" /></span>
                <h2 className="mt-4 font-bold text-ink-900">{title}</h2>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </Section>
        <Section title="The team">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{TEAM_MEMBERS.map(m => <Person key={m.name} name={m.name} line={`${m.role} · ${m.team}`} />)}</div>
        </Section>
        <Section title="Guided by">
          <div className="grid gap-4 sm:grid-cols-3">{GUIDES.map(g => <Person key={g.name} name={g.name} line={g.title} />)}</div>
        </Section>
        <Section title="Built with">
          <ul className="flex flex-wrap gap-2">{TECH.map(t => <li key={t} className="badge border-slate-200 bg-white py-1.5 text-slate-700">{t}</li>)}</ul>
        </Section>
      </main>
      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">CapTrack · Department of Computer Engineering · Fr. CRIT</footer>
    </div>
  );
}
