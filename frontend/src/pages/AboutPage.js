import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Logo } from '../components/Layout';
import { Segmented } from '../components/ui';

const REPO = 'https://github.com/Aarya-Mhatre69/CapTrack';

const SOCIALS = [
  ['GitHub', 'https://github.com/Aarya-Mhatre69', 'M12 .5a12 12 0 00-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 016 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0012 .5z'],
  ['LinkedIn', 'https://www.linkedin.com/in/aarya-mhatre-3b98a7289/', 'M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 110-4.12 2.06 2.06 0 010 4.12zm1.78 13.02H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z'],
  ['Instagram', 'https://www.instagram.com/aaryamhhatre/', 'M7.5 2h9A5.5 5.5 0 0122 7.5v9a5.5 5.5 0 01-5.5 5.5h-9A5.5 5.5 0 012 16.5v-9A5.5 5.5 0 017.5 2zm0 2A3.5 3.5 0 004 7.5v9A3.5 3.5 0 007.5 20h9a3.5 3.5 0 003.5-3.5v-9A3.5 3.5 0 0016.5 4h-9zM12 7a5 5 0 110 10 5 5 0 010-10zm0 2a3 3 0 100 6 3 3 0 000-6zm5.25-3.5a1.25 1.25 0 110 2.5 1.25 1.25 0 010-2.5z'],
];

const FEATURES = [
  ['shield', 'Two-step team approval', 'A mentor accepts the team, then the coordinator activates it. Rejected teams can fix their details and apply again.', 'md:col-span-2', true],
  ['book', 'Weekly logbook', 'Teams record each week. Mentors sign it, and signed weeks print on the interaction sheet.'],
  ['upload', 'Versioned submissions', 'Drag in PDFs. Every upload is a new version, and late ones are marked.'],
  ['award', 'Rubric-based marks', 'Define the criteria once, grade each student, and publish when ready.'],
  ['shuffle', 'Mentor allocation board', 'Drag teams onto mentors and see each mentor’s load.'],
  ['chart', 'Programme analytics', 'Weekly activity, milestone progress and a list of teams that need attention.', 'md:col-span-2'],
  ['board', 'Team task board', 'Plan work in columns with owners, priorities and due dates.', 'md:col-span-4'],
];

const STEPS = [
  ['Register', 'The team signs up and requests a mentor.'],
  ['Approve', 'The mentor accepts and the coordinator activates.'],
  ['Build', 'Milestones, tasks, submissions and weekly logs.'],
  ['Assess', 'Reviews, rubric marks, interaction sheets and Excel reports.'],
];

const ROLES = {
  students: ['For student teams', 'Always know what to do next.', ['An “Up next” prompt, deadline calendar and logbook streak', 'Feedback and discussion on every submission', 'Published marks and a printable interaction sheet']],
  mentors: ['For mentors', 'Guide every team from one queue.', ['Team requests, reviews and logbooks that are waiting for you', 'Approve a submission or ask for changes in one step', 'A full record of each team you supervise']],
  coordinators: ['For coordinators', 'Run the whole programme with confidence.', ['A cockpit that surfaces teams falling behind', 'Mentor accounts, allocation, milestones and review rubrics', 'A searchable audit log and Excel export']],
};

const TRUST = [
  ['key', 'Role-based access', 'Each team’s records are limited to the team, its mentor and coordinators.'],
  ['project', 'Private files', 'Uploaded reports are downloaded only after an access check.'],
  ['list', 'Accountable records', 'Key approvals, reviews and marks are written to an audit log.'],
];

const External = ({ href, className, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
);

const Heading = ({ eyebrow, title, text }) => (
  <div className="mx-auto mb-8 max-w-2xl text-center">
    <p className="eyebrow">{eyebrow}</p>
    <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">{title}</h2>
    {text && <p className="mt-3 text-slate-600">{text}</p>}
  </div>
);

// A decorative sketch of the product, hidden from screen readers.
const Preview = () => (
  <div aria-hidden="true" className="mx-auto mt-10 grid max-w-3xl items-end gap-3 text-left sm:grid-cols-3">
    <div className="glass p-4">
      <p className="text-xs font-semibold text-blue-100">Weekly logbook</p>
      <p className="mt-2 flex items-center gap-2 font-bold"><Icon name="check" />Signed by mentor</p>
    </div>
    <div className="rounded-2xl bg-white p-5 text-ink-900 shadow-2xl">
      <p className="text-xs font-semibold text-slate-500">Milestone progress</p>
      {[['Synopsis', 'w-full'], ['Prototype', 'w-2/3'], ['Final report', 'w-1/4']].map(([label, width]) => (
        <div key={label} className="mt-3">
          <p className="mb-1 text-xs font-semibold">{label}</p>
          <div className="h-2 rounded-full bg-brand-50"><div className={`h-full rounded-full bg-brand-600 ${width}`} /></div>
        </div>
      ))}
    </div>
    <div className="glass p-4">
      <p className="text-xs font-semibold text-blue-100">Review marks</p>
      <p className="mt-2 flex items-center gap-2 font-bold"><Icon name="award" />Published to team</p>
    </div>
  </div>
);

export default function AboutPage() {
  const [role, setRole] = useState('students');
  const [roleTitle, roleLine, rolePoints] = ROLES[role];

  return (
    <div className="grid-paper min-h-screen">
      <nav className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200/70 bg-white/80 px-4 py-3 backdrop-blur sm:px-8">
        <Link to="/" aria-label="CapTrack home"><Logo /></Link>
        <div className="flex items-center gap-2">
          <External href={REPO} className="btn-secondary btn-sm">Source code</External>
          <Link to="/login" className="btn-primary btn-sm">Sign in</Link>
        </div>
      </nav>

      <main className="mx-auto max-w-6xl space-y-20 px-4 py-6 sm:px-8">
        <header className="hero px-5 py-12 text-center sm:px-12 sm:py-16">
          <div className="relative">
            <p className="inline-block rounded-full border border-white/30 bg-white/10 px-4 py-1.5 text-xs font-semibold backdrop-blur">Open-source platform for college capstones</p>
            <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">
              Run every capstone project from <span className="text-brand-200">one place</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-blue-100">CapTrack brings team registration, mentoring, submissions and assessment into a single record for students, mentors and coordinators.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link to="/login" className="btn-white">Get started<Icon name="arrow" /></Link>
              <a href="#features" className="btn-ghost-light">Explore features</a>
            </div>
            <Preview />
          </div>
        </header>

        <section id="features" className="scroll-mt-20">
          <Heading eyebrow="Features" title="Everything a capstone cycle needs" text="Less chasing over spreadsheets and chat groups, and a clearer academic record." />
          <div className="grid gap-4 md:grid-cols-4">
            {FEATURES.map(([icon, title, text, span = '', featured]) => (
              <article key={title} className={`${span} ${featured ? 'hero p-6' : 'card-hover p-6'}`}>
                <div className="relative">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${featured ? 'bg-white text-brand-700' : 'bg-brand-50 text-brand-700'}`}><Icon name={icon} className="h-5 w-5" /></span>
                  <h3 className={`mt-4 font-bold ${featured ? 'text-lg text-white' : 'text-ink-900'}`}>{title}</h3>
                  <p className={`mt-1.5 text-sm ${featured ? 'text-blue-100' : 'text-slate-600'}`}>{text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section>
          <Heading eyebrow="How it works" title="From sign-up to final review" />
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="card p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
                <h3 className="mt-3 font-bold text-ink-900">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="text-center">
          <Heading eyebrow="Built for everyone involved" title="One platform, three workspaces" />
          <Segmented label="Choose a role" value={role} onChange={setRole} options={[['students', 'Students'], ['mentors', 'Mentors'], ['coordinators', 'Coordinators']]} />
          <div key={role} className="card mx-auto mt-5 max-w-2xl animate-rise p-6 text-left sm:p-8">
            <p className="eyebrow">{roleTitle}</p>
            <h3 className="mt-1 text-xl font-extrabold text-ink-900">{roleLine}</h3>
            <ul className="mt-4 space-y-3">
              {rolePoints.map(point => (
                <li key={point} className="flex items-start gap-3 text-sm text-slate-700">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><Icon name="check" className="h-3 w-3" /></span>{point}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section>
          <Heading eyebrow="Security" title="Student records, handled with care" />
          <div className="grid gap-4 md:grid-cols-3">
            {TRUST.map(([icon, title, text]) => (
              <div key={title} className="card flex gap-4 p-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon name={icon} className="h-5 w-5" /></span>
                <div><h3 className="font-bold text-ink-900">{title}</h3><p className="mt-1 text-sm text-slate-600">{text}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section id="creator" className="stripes overflow-hidden rounded-3xl p-6 text-white sm:p-12">
          <div className="flex flex-col items-center gap-8 text-center md:flex-row md:text-left">
            <span aria-hidden="true" className="flex h-28 w-28 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-400 to-brand-700 text-4xl font-extrabold shadow-glass">AM</span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.14em] text-brand-300">About the creator</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Aarya Mhatre</h2>
              <p className="mt-1 font-semibold text-blue-100">Creator and developer of CapTrack</p>
              <p className="mt-3 max-w-xl text-blue-100/80">I made CapTrack. I build AI-powered systems and full-stack applications, the kind that solve real problems, and I believe in shipping over perfecting.</p>
              <ul className="mt-5 flex flex-wrap justify-center gap-3 md:justify-start">
                {SOCIALS.map(([name, href, path]) => (
                  <li key={name}>
                    <External href={href} className="btn-ghost-light">
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true"><path d={path} /></svg>{name}
                    </External>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="hero px-5 py-12 text-center">
          <div className="relative">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">Bring your capstones on track</h2>
            <p className="mx-auto mt-3 max-w-lg text-blue-100">Sign in to your workspace, or take the source code and run CapTrack at your college.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/login" className="btn-white">Sign in<Icon name="arrow" /></Link>
              <External href={REPO} className="btn-ghost-light">View on GitHub</External>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 px-4 py-8 text-center text-sm text-slate-500">CapTrack · Created by Aarya Mhatre</footer>
    </div>
  );
}
