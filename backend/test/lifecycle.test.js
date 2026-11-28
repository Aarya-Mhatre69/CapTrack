// End-to-end lifecycle test. Needs a throwaway LOCAL MongoDB:
//   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/captrack_test npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const uri = process.env.TEST_MONGODB_URI || '';
const local = /^mongodb:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(uri);

if (!local) {
  test('lifecycle (skipped: set TEST_MONGODB_URI to a local database)', { skip: true }, () => {});
} else {
  const uploads = fs.mkdtempSync(path.join(os.tmpdir(), 'captrack-uploads-'));
  Object.assign(process.env, {
    MONGODB_URI: uri, JWT_SECRET: 'test-only-secret-that-is-long-enough-123456',
    INSTITUTION_MASTER_KEY: 'test-master-key', UPLOAD_DIR: uploads, NODE_ENV: 'test',
  });
  const mongoose = require('mongoose');
  const app = require('../src/index');
  const { endOfDay, weekStart, academicYear, istDay, DAY } = require('../src/utils/dates');

  let server;
  let base;
  const ctx = {};

  async function call(method, route, { token, body, form } = {}) {
    const res = await fetch(base + route, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
      body: form || (body && JSON.stringify(body)),
    });
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, data, headers: res.headers };
  }
  const ok = async (...args) => {
    const r = await call(...args);
    assert.ok(r.status < 300, `${args[0]} ${args[1]} -> ${r.status} ${JSON.stringify(r.data)}`);
    return r.data;
  };

  const pdfForm = (milestoneId, content, name = 'report.pdf') => {
    const form = new FormData();
    form.append('title', 'Synopsis');
    form.append('milestoneId', milestoneId);
    form.append('files', new Blob([content], { type: 'application/pdf' }), name);
    return form;
  };

  before(async () => {
    await mongoose.connect(uri);
    await mongoose.connection.db.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map(m => m.syncIndexes()));
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}/api`;
  });
  after(async () => {
    server.close();
    await mongoose.disconnect();
    fs.rmSync(uploads, { recursive: true, force: true });
  });

  test('dates are interpreted in IST', () => {
    assert.equal(endOfDay('2026-03-10T00:00:00Z').toISOString(), '2026-03-10T18:29:59.999Z');
    assert.equal(istDay(weekStart(new Date('2026-11-29T20:00:00Z'))), '2026-11-30');
    assert.equal(academicYear(new Date('2026-11-28T00:00:00Z')), '2026-27');
    assert.equal(academicYear(new Date('2026-03-01T00:00:00Z')), '2025-26');
  });

  test('staff accounts: coordinator key, and mentors need approval', async () => {
    const coordinator = { name: 'Coord One', email: 'coord@test.edu', password: 'password-123' };
    assert.equal((await call('POST', '/auth/register/coordinator', { body: { ...coordinator, institutionKey: 'wrong' } })).status, 403);
    await ok('POST', '/auth/register/coordinator', { body: { ...coordinator, institutionKey: 'test-master-key' } });
    ctx.coord = (await ok('POST', '/auth/login/user', { body: { email: coordinator.email, password: coordinator.password } })).token;

    for (const n of [1, 2]) {
      await ok('POST', '/auth/register/mentor', { body: { name: `Mentor ${n}`, email: `m${n}@test.edu`, password: 'password-123' } });
    }
    const login = { email: 'm1@test.edu', password: 'password-123' };
    assert.equal((await call('POST', '/auth/login/user', { body: login })).status, 403);
    assert.equal((await ok('GET', '/auth/mentors')).length, 0);

    const mentors = await ok('GET', '/coordinator/mentors', { token: ctx.coord });
    for (const m of mentors) await ok('PUT', `/coordinator/mentors/${m.id}`, { token: ctx.coord, body: { approved: true } });
    ctx.mentorId = mentors[0].id;
    ctx.mentor = (await ok('POST', '/auth/login/user', { body: login })).token;
    ctx.other = (await ok('POST', '/auth/login/user', { body: { ...login, email: 'm2@test.edu' } })).token;
  });

  test('malformed input is rejected without crashing the server', async () => {
    assert.equal((await call('POST', '/mentor/reviews', { token: ctx.mentor, body: { comment: 1 } })).status, 422);
    assert.equal((await call('POST', '/auth/login/user', { body: { email: { $ne: null }, password: 'x' } })).status, 422);
    assert.equal((await call('GET', '/teams/not-an-id', { token: ctx.coord })).status, 400);
    assert.equal((await ok('GET', '/health')).status, 'ok');
  });

  test('team registration accepts blank CGPI and blocks duplicate roll numbers', async () => {
    const body = {
      leaderName: 'Asha Rao', leaderRollNumber: '1111111', leaderCgpi: '', requestedMentorId: ctx.mentorId,
      members: [{ name: 'Ben Dias', rollNumber: '2222222', cgpi: '' }],
    };
    const created = await ok('POST', '/auth/register/team', { body });
    assert.equal(created.password.length, 12);
    ctx.teamCode = created.teamCode;
    const dupe = await call('POST', '/auth/register/team', { body: { ...body, leaderRollNumber: '2222222', members: [] } });
    assert.equal(dupe.status, 409);
    const login = await ok('POST', '/auth/login/team', { body: { teamCode: created.teamCode, password: created.password } });
    ctx.team = login.token;
    ctx.teamId = login.user.id;
    assert.equal((await call('GET', '/student/workspace', { token: ctx.team })).status, 403);
  });

  test('simultaneous registrations get different team IDs', async () => {
    const results = await Promise.all([3, 4, 5, 6].map(n => ok('POST', '/auth/register/team', {
      body: { leaderName: `Leader ${n}`, leaderRollNumber: String(n).repeat(7) },
    })));
    assert.equal(new Set(results.map(r => r.teamCode)).size, 4);
  });

  test('rejected teams can resubmit, then pass both approvals', async () => {
    await ok('POST', `/mentor/reject-team/${ctx.teamId}`, { token: ctx.mentor, body: { reason: 'Add the third member' } });
    await ok('PUT', '/student/registration', {
      token: ctx.team,
      body: { leaderName: 'Asha Rao', requestedMentorId: ctx.mentorId, members: [{ name: 'Ben Dias', rollNumber: '2222222' }] },
    });
    await ok('POST', `/mentor/approve-team/${ctx.teamId}`, { token: ctx.mentor, body: {} });
    await ok('POST', `/coordinator/teams/${ctx.teamId}/activate`, { token: ctx.coord, body: {} });
    assert.equal((await ok('GET', '/me', { token: ctx.team })).status, 'ACTIVE');
    assert.equal((await call('POST', `/coordinator/teams/${ctx.teamId}/reject`, { token: ctx.coord, body: {} })).status, 409);
    assert.equal((await call('POST', `/coordinator/teams/${ctx.teamId}/force-assign`, { token: ctx.coord, body: { mentorId: null } })).status, 409);
  });

  test('uploads must be real PDFs and rejected files are removed', async () => {
    const [milestone] = await ok('POST', '/coordinator/milestones', {
      token: ctx.coord, body: { title: 'Synopsis', deadline: istDay(new Date(Date.now() + 5 * DAY)), teamIds: [ctx.teamId] },
    });
    ctx.milestoneId = milestone.id;
    const fake = await call('POST', '/student/submissions', { token: ctx.team, form: pdfForm(milestone.id, '<script>alert(1)</script>') });
    assert.equal(fake.status, 422);
    const script = await call('POST', '/student/submissions', { token: ctx.team, form: pdfForm(milestone.id, '%PDF-1.4', 'evil.html') });
    assert.equal(script.status, 400);
    assert.deepEqual(fs.readdirSync(uploads), []);
  });

  test('changes requested allows a new version; approval completes the milestone', async () => {
    const upload = () => ok('POST', '/student/submissions', { token: ctx.team, form: pdfForm(ctx.milestoneId, '%PDF-1.4\n%test') });
    const v1 = await upload();
    assert.equal(v1.isLate, false);
    await ok('POST', '/mentor/reviews', { token: ctx.mentor, body: { submissionId: v1.id, comment: 'Expand scope', approved: false } });
    let workspace = await ok('GET', '/student/workspace', { token: ctx.team });
    assert.equal(workspace.milestones[0].status, 'REJECTED');

    const v2 = await upload();
    assert.equal(v2.version, 2);
    assert.equal((await call('POST', '/mentor/reviews', { token: ctx.mentor, body: { submissionId: v1.id, comment: 'old', approved: true } })).status, 409);
    await ok('POST', '/mentor/reviews', { token: ctx.mentor, body: { submissionId: v2.id, comment: 'Good', approved: true } });
    workspace = await ok('GET', '/student/workspace', { token: ctx.team });
    assert.equal(workspace.milestones[0].status, 'APPROVED');
    assert.equal(workspace.submissions[0].files[0].storedName, undefined);
    ctx.submissionId = v2.id;
    assert.equal((await call('DELETE', `/coordinator/milestones/${ctx.milestoneId}`, { token: ctx.coord })).status, 409);
  });

  test('files and records are private to the team, its mentor and coordinators', async () => {
    const route = `/submissions/${ctx.submissionId}/files/0`;
    assert.equal((await call('GET', route)).status, 401);
    assert.equal((await call('GET', route, { token: ctx.other })).status, 403);
    assert.equal((await call('GET', `/teams/${ctx.teamId}`, { token: ctx.other })).status, 403);
    assert.equal((await call('GET', `/teams/${ctx.teamId}`, { token: ctx.team })).status, 403);
    for (const token of [ctx.team, ctx.mentor, ctx.coord]) {
      const res = await call('GET', route, { token });
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-disposition'), /^attachment/);
    }
    const direct = await fetch(base.replace('/api', `/uploads/${fs.readdirSync(uploads)[0]}`));
    assert.equal(direct.status, 404);
  });

  test('comments notify the other side', async () => {
    await ok('POST', `/submissions/${ctx.submissionId}/comments`, { token: ctx.team, body: { body: 'Latency < 5ms now' } });
    const thread = await ok('GET', `/submissions/${ctx.submissionId}/comments`, { token: ctx.mentor });
    assert.equal(thread[0].body, 'Latency < 5ms now');
    assert.ok((await ok('GET', '/notifications', { token: ctx.mentor })).unread > 0);
    await ok('POST', '/notifications/read', { token: ctx.mentor, body: {} });
    assert.equal((await ok('GET', '/notifications', { token: ctx.mentor })).unread, 0);
  });

  test('logbook: submit, sign, then locked', async () => {
    const body = { weekOf: istDay(new Date()), workDone: 'Built the first prototype end to end.', nextPlan: 'Test it' };
    const entry = await ok('PUT', '/student/logbook', { token: ctx.team, body });
    await ok('POST', `/mentor/logbook/${entry.id}/sign`, { token: ctx.mentor, body: { action: 'SIGN' } });
    assert.equal((await call('PUT', '/student/logbook', { token: ctx.team, body })).status, 409);
    const future = { ...body, weekOf: istDay(new Date(Date.now() + 14 * DAY)) };
    assert.equal((await call('PUT', '/student/logbook', { token: ctx.team, body: future })).status, 422);
  });

  test('marks: bounded by the rubric, hidden until published, then locked', async () => {
    const rubric = await ok('POST', '/coordinator/rubrics', {
      token: ctx.coord, body: { name: 'Review 1', criteria: [{ name: 'Design', maxMarks: 10 }] },
    });
    const evaluation = (marks, published) => ({
      rubricId: rubric.id, teamId: ctx.teamId, published,
      scores: [{ name: 'Asha Rao', rollNumber: '1111111', marks: [marks] }, { name: 'Ben Dias', rollNumber: '2222222', marks: [7] }],
    });
    assert.equal((await call('PUT', '/mentor/evaluations', { token: ctx.mentor, body: evaluation(11, false) })).status, 422);
    await ok('PUT', '/mentor/evaluations', { token: ctx.mentor, body: evaluation(8, false) });
    assert.equal((await ok('GET', '/student/workspace', { token: ctx.team })).evaluations.length, 0);
    await ok('PUT', '/mentor/evaluations', { token: ctx.mentor, body: evaluation(9, true) });
    assert.equal((await ok('GET', '/student/workspace', { token: ctx.team })).evaluations.length, 1);
    assert.equal((await call('PUT', '/mentor/evaluations', { token: ctx.mentor, body: evaluation(10, true) })).status, 409);
  });

  test('task board persists order within a column', async () => {
    const a = await ok('POST', '/student/kanban', { token: ctx.team, body: { title: 'A' } });
    const b = await ok('POST', '/student/kanban', { token: ctx.team, body: { title: 'B' } });
    await ok('PUT', '/student/kanban/reorder', { token: ctx.team, body: { status: 'TODO', ids: [b.id, a.id] } });
    for (const [route, token] of [['/student/kanban', ctx.team], [`/teams/${ctx.teamId}/kanban`, ctx.mentor]]) {
      const tasks = await ok('GET', route, { token });
      assert.deepEqual(tasks.map(t => t.title), ['B', 'A']);
    }
  });

  test('reports and analytics', async () => {
    const pdf = await ok('GET', '/reports/pdf/me', { token: ctx.team });
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    await ok('GET', `/reports/pdf/${ctx.teamId}`, { token: ctx.mentor });
    const xlsx = await ok('GET', '/reports/excel', { token: ctx.coord });
    assert.equal(xlsx.subarray(0, 2).toString(), 'PK');
    const overview = await ok('GET', '/coordinator/overview', { token: ctx.coord });
    assert.equal(overview.teams.ACTIVE, 1);
    assert.equal(overview.milestones.APPROVED, 1);
    assert.equal(overview.pendingReviews, 0);
    assert.equal(overview.logbook.loggedThisWeek, 1);
    assert.ok((await ok('GET', '/coordinator/audit-log?q=MARKS&limit=-5', { token: ctx.coord })).total >= 2);
  });

  test('password reset, revocation and disabling take effect immediately', async () => {
    const reset = await ok('POST', `/coordinator/teams/${ctx.teamId}/reset-password`, { token: ctx.coord, body: {} });
    assert.equal((await call('GET', '/me', { token: ctx.team })).status, 401);
    const token = (await ok('POST', '/auth/login/team', { body: { teamCode: ctx.teamCode, password: reset.password } })).token;
    const changed = await ok('PUT', '/me/password', { token, body: { currentPassword: reset.password, newPassword: 'brand-new-pass' } });
    await ok('GET', '/me', { token: changed.token });

    await ok('POST', `/coordinator/teams/${ctx.teamId}/revoke`, { token: ctx.coord, body: { reason: 'Re-scope' } });
    assert.equal((await call('GET', '/student/workspace', { token: changed.token })).status, 403);
    assert.equal((await call('GET', `/teams/${ctx.teamId}`, { token: ctx.mentor })).status, 403);
    assert.equal((await ok('GET', '/mentor/pending-teams', { token: ctx.mentor })).length, 1);

    await ok('PUT', `/coordinator/mentors/${ctx.mentorId}`, { token: ctx.coord, body: { disabled: true } });
    assert.equal((await call('GET', '/mentor/teams', { token: ctx.mentor })).status, 401);
  });

  test('public demo mode blocks actions that would spoil the demo for others', async () => {
    process.env.DEMO_MODE = 'true';
    try {
      for (const [method, route] of [['PUT', '/me/password'], ['PUT', '/ME/Password/'], ['POST', '/student/submissions']]) {
        assert.equal((await call(method, route, { token: ctx.coord, body: {} })).status, 403, route);
      }
      await ok('GET', '/coordinator/overview', { token: ctx.coord });
    } finally {
      delete process.env.DEMO_MODE;
    }
  });

  test('repeated wrong passwords are throttled per account', async () => {
    let last;
    for (let i = 0; i < 12; i += 1) {
      last = await call('POST', '/auth/login/user', { body: { email: 'brute@test.edu', password: 'nope' } });
    }
    assert.equal(last.status, 429);
    await ok('POST', '/auth/login/user', { body: { email: 'coord@test.edu', password: 'password-123' } });
  });
}
