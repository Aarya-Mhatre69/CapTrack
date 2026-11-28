import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import Icon from '../components/Icon';
import TeamForm from '../components/TeamForm';
import { Logo } from '../components/Layout';
import { Credentials, Field, Segmented } from '../components/ui';

// One-click demo accounts are strictly opt-in: local development, or a throwaway public demo.
// Never set REACT_APP_DEMO on a deployment that holds real records.
const DEMO = process.env.REACT_APP_DEMO === 'true'
  ? [
    ['Student', 'Aarav Patel', { teamCode: '2026001', password: 'Demo@1234' }],
    ['Mentor', 'Prof. Rajesh Iyer', { email: 'mentor@demo.edu', password: 'Demo@1234' }],
    ['Coordinator', 'Dr. Priya Sharma', { email: 'coordinator@demo.edu', password: 'Demo@1234' }],
  ] : [];

const FEATURES = [
  ['shield', 'Two-step approval', 'Mentor first, coordinator second.'],
  ['book', 'Signed weekly logbook', 'Your interaction sheet writes itself.'],
  ['award', 'Rubric-based marks', 'Published to students, exported to Excel.'],
];

function SignIn({ staff, prefill }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ teamCode: '', email: '', password: '', ...prefill });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));

  const signIn = async body => {
    setError('');
    setBusy(true);
    try {
      const data = await api.post(`/auth/login/${body.email ? 'user' : 'team'}`, body);
      login(data.token, data.user);
      navigate('/');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const submit = e => {
    e.preventDefault();
    signIn(staff ? { email: form.email, password: form.password } : { teamCode: form.teamCode.trim(), password: form.password });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <ErrorNote>{error}</ErrorNote>}
      {staff
        ? <Field label="Email" required><input type="email" className="input" autoComplete="username" value={form.email} onChange={set('email')} /></Field>
        : <Field label="Team ID" required><input className="input" autoComplete="username" inputMode="numeric" placeholder="2026001" value={form.teamCode} onChange={set('teamCode')} /></Field>}
      <Field label="Password" required><input type="password" className="input" autoComplete="current-password" value={form.password} onChange={set('password')} /></Field>
      <button type="submit" className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}<Icon name="arrow" /></button>
      <p className="text-center text-xs text-slate-500">Forgot your password? Ask your coordinator to reset it.</p>
      {DEMO.length > 0 && (
        <div className="border-t border-slate-100 pt-4">
          <p className="mb-2 text-center text-xs font-semibold text-slate-500">Quick demo login</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {DEMO.map(([role, name, body]) => (
              <button key={role} type="button" disabled={busy} onClick={() => signIn(body)}
                className="card-hover px-2 py-2.5 text-center disabled:opacity-50">
                <span className="block text-sm font-bold text-brand-700">{role}</span>
                <span className="block truncate text-xs text-slate-500">{name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}

const ErrorNote = ({ children }) => (
  <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800"><Icon name="alert" className="mt-0.5 h-4 w-4" />{children}</p>
);

function TeamRegistration({ onDone }) {
  const [credentials, setCredentials] = useState(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Leaving the page now would lose the only copy of the password.
  useEffect(() => {
    if (!credentials || saved) return undefined;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [credentials, saved]);

  const submit = async body => {
    setError('');
    setBusy(true);
    try { setCredentials(await api.post('/auth/register/team', body)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  if (credentials) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-emerald-800">Team registered</h2>
        <Credentials filename={`captrack_${credentials.teamCode}.txt`} fields={[['Team ID', credentials.teamCode], ['Password', credentials.password]]} />
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={saved} onChange={e => setSaved(e.target.checked)} />I have saved the Team ID and password.</label>
        <button type="button" className="btn-primary w-full" disabled={!saved} onClick={() => onDone(credentials.teamCode)}>Continue to sign in</button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {error && <ErrorNote>{error}</ErrorNote>}
      <TeamForm submitLabel="Register team" busy={busy} onSubmit={submit} />
    </div>
  );
}

function StaffRegistration({ onDone }) {
  const [role, setRole] = useState('mentor');
  const [form, setForm] = useState({ name: '', email: '', password: '', department: '', expertise: '', institutionKey: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));

  const submit = async e => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const { name, email, password, department, expertise, institutionKey } = form;
    const body = { name, email, password, department, ...(role === 'mentor' ? { expertise } : { institutionKey }) };
    try { setMessage((await api.post(`/auth/register/${role}`, body)).message); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  if (message) {
    return (
      <div className="space-y-4 text-center">
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">{message}</p>
        <button type="button" className="btn-primary w-full" onClick={() => onDone(form.email)}>Back to sign in</button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Segmented label="Account type" value={role} onChange={setRole} options={[['mentor', 'Mentor'], ['coordinator', 'Coordinator']]} />
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label="Full name" required><input className="input" minLength={2} maxLength={80} autoComplete="name" value={form.name} onChange={set('name')} /></Field>
      <Field label="College email" required><input type="email" className="input" autoComplete="email" value={form.email} onChange={set('email')} /></Field>
      <Field label="Password" required hint="At least 8 characters"><input type="password" className="input" minLength={8} maxLength={72} autoComplete="new-password" value={form.password} onChange={set('password')} /></Field>
      <Field label="Department"><input className="input" maxLength={100} value={form.department} onChange={set('department')} /></Field>
      {role === 'mentor'
        ? <Field label="Expertise" hint="Students see this when choosing a mentor."><input className="input" maxLength={200} placeholder="Machine learning, IoT" value={form.expertise} onChange={set('expertise')} /></Field>
        : <Field label="Institution Master Key" required hint="Issued by your system administrator."><input type="password" className="input" autoComplete="off" value={form.institutionKey} onChange={set('institutionKey')} /></Field>}
      <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Submitting…' : role === 'mentor' ? 'Request mentor account' : 'Create coordinator account'}</button>
    </form>
  );
}

export default function LoginPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [audience, setAudience] = useState('team');
  const [mode, setMode] = useState('login');
  const [prefill, setPrefill] = useState({});
  const staff = audience === 'staff';

  useEffect(() => { if (user) navigate('/', { replace: true }); }, [user, navigate]);

  const backToLogin = values => { setPrefill(values); setMode('login'); };
  const switchAudience = next => { setAudience(next); setMode('login'); setPrefill({}); };

  return (
    <div className="stripes min-h-screen lg:grid lg:grid-cols-[1.1fr_1fr]">
      <section className="relative flex flex-col justify-between gap-8 px-6 py-8 text-white sm:px-12 lg:sticky lg:top-0 lg:h-screen">
        <Logo light />
        <div className="max-w-lg">
          <h1 className="text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">Every capstone,<br /><span className="text-brand-300">on track.</span></h1>
          <p className="mt-4 text-blue-100/80">One place for teams, mentors and coordinators, from registration to the final review.</p>
          <ul className="mt-8 hidden space-y-3 lg:block">
            {FEATURES.map(([icon, title, text], i) => (
              <li key={title} className="glass flex max-w-md animate-rise items-center gap-4 p-4" style={{ animationDelay: `${i * 90}ms`, marginLeft: `${i * 28}px` }}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700"><Icon name={icon} className="h-5 w-5" /></span>
                <span><span className="block font-bold">{title}</span><span className="block text-sm text-blue-100/80">{text}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <p className="hidden text-xs text-blue-100/60 lg:block"><Link to="/about" className="underline-offset-4 hover:underline">About CapTrack</Link></p>
      </section>

      <main className="flex items-center justify-center p-4 sm:p-8 lg:m-4 lg:rounded-3xl lg:bg-canvas">
        <div className="card w-full max-w-md animate-rise p-6 shadow-lift sm:p-8">
          <Segmented label="Who are you?" value={audience} onChange={switchAudience} options={[['team', 'Student team'], ['staff', 'Mentor / Coordinator']]} />
          <h2 className="mb-5 mt-6 text-xl font-extrabold text-ink-900">
            {mode === 'login' ? 'Welcome back' : staff ? 'Create a staff account' : 'Register your team'}
          </h2>
          {mode === 'login' && <SignIn key={audience} staff={staff} prefill={prefill} />}
          {mode === 'register' && !staff && <TeamRegistration onDone={teamCode => backToLogin({ teamCode })} />}
          {mode === 'register' && staff && <StaffRegistration onDone={email => backToLogin({ email })} />}
          <p className="mt-6 text-center text-sm text-slate-600">
            {mode === 'login' ? (staff ? 'New to the portal? ' : 'New team? ') : 'Already registered? '}
            <button type="button" className="link" onClick={() => { setPrefill({}); setMode(mode === 'login' ? 'register' : 'login'); }}>{mode === 'login' ? 'Register' : 'Sign in'}</button>
          </p>
          <p className="mt-3 text-center text-xs lg:hidden"><Link to="/about" className="link">About CapTrack</Link></p>
        </div>
      </main>
    </div>
  );
}
