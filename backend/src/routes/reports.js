const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const Team = require('../models/Team');
const teamDetails = require('../utils/teamDetail');
const loadTeam = require('../utils/access');
const { safeRouter } = require('../utils/http');
const { authenticate, requireRole, requireTeam, requireActiveTeam } = require('../middleware/auth');
const { academicYear } = require('../utils/dates');
const interactionSheet = require('../utils/interactionSheet');

const router = safeRouter();
router.use(authenticate);

const INSTITUTION = () => process.env.INSTITUTION_NAME || 'Fr. CRIT';

async function sendSheet(res, team, options) {
  await team.populate('mentorId', 'name department');
  const [detail] = await teamDetails([team], options);
  const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true, info: { Title: `Interaction Sheet ${detail.teamCode}` } });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="interaction_${detail.teamCode}.pdf"` });
  doc.pipe(res);
  interactionSheet(doc, detail, { institution: INSTITUTION(), year: academicYear() });
  doc.end();
}

// A team's own sheet shows published marks only; staff copies follow the same rule so no draft is ever printed.
router.get('/pdf/me', requireTeam, requireActiveTeam, async (req, res) => {
  await sendSheet(res, await Team.findById(req.auth.id), { publishedOnly: true });
});

router.get('/pdf/:teamId', requireRole('MENTOR', 'COORDINATOR'), async (req, res) => {
  await sendSheet(res, await loadTeam(req.auth, req.params.teamId), { publishedOnly: true });
});

// ─── Excel report ────────────────────────────────────────────────────────────
function sheet(workbook, name, columns, rows) {
  const ws = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = columns.map(([header, key, width]) => ({ header, key, width }));
  rows.forEach(r => ws.addRow(r));
  ws.getRow(1).height = 22;
  ws.getRow(1).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D3FBF' } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle' };
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
}

const day = d => new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });

router.get('/excel', requireRole('COORDINATOR'), async (req, res) => {
  const teams = await Team.find().populate('mentorId', 'name').sort({ teamUniqueId: 1 });
  const details = await teamDetails(teams);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'CapTrack';
  wb.created = new Date();

  sheet(wb, 'Teams', [
    ['Team ID', 'teamCode', 12], ['Leader', 'leader', 22], ['Roll number', 'roll', 14], ['Project', 'project', 40],
    ['Type', 'type', 10], ['Mentor', 'mentor', 22], ['Status', 'status', 18], ['Milestones', 'milestones', 12],
    ['Approved', 'approved', 10], ['Submissions', 'submissions', 13], ['Late', 'late', 8], ['Weeks signed', 'signed', 13],
  ], details.map(t => ({
    teamCode: t.teamCode, leader: t.leaderName, roll: t.rollNumber, project: t.projectTitle || 'Not submitted',
    type: t.type, mentor: t.mentor?.name || 'Not assigned', status: t.status,
    milestones: t.milestones.length, approved: t.milestones.filter(m => m.status === 'APPROVED').length,
    submissions: t.submissions.length, late: t.submissions.filter(x => x.isLate).length,
    signed: t.logbook.filter(l => l.status === 'SIGNED').length,
  })));

  sheet(wb, 'Milestones', [['Team ID', 'teamCode', 12], ['Leader', 'leader', 22], ['Title', 'title', 40], ['Deadline', 'deadline', 14], ['Status', 'status', 18]],
    details.flatMap(t => t.milestones.map(m => ({
      teamCode: t.teamCode, leader: t.leaderName, title: m.title, deadline: day(m.deadline),
      status: m.status === 'REJECTED' ? 'CHANGES REQUESTED' : m.status,
    }))));

  // One row per student per review: the shape exam cells need for mark entry.
  sheet(wb, 'Marks', [
    ['Review', 'review', 24], ['Team ID', 'teamCode', 12], ['Student', 'student', 24], ['Roll number', 'roll', 14],
    ['Breakdown', 'breakdown', 60], ['Total', 'total', 8], ['Out of', 'max', 8], ['Published', 'published', 11], ['Evaluator', 'evaluator', 22],
  ], details.flatMap(t => t.evaluations.flatMap(e => e.scores.map(r => ({
    review: e.rubricName, teamCode: t.teamCode, student: r.name, roll: r.rollNumber,
    breakdown: e.criteria.map((c, i) => `${c.name}: ${r.marks[i]}/${c.maxMarks}`).join('; '),
    total: r.marks.reduce((a, b) => a + b, 0), max: e.criteria.reduce((a, c) => a + c.maxMarks, 0),
    published: e.published ? 'Yes' : 'Draft', evaluator: e.evaluatorName,
  })))));

  sheet(wb, 'Logbook', [
    ['Team ID', 'teamCode', 12], ['Week of', 'week', 12], ['Work done', 'work', 60], ['Next plan', 'plan', 40],
    ['Blockers', 'blockers', 30], ['Status', 'status', 12], ['Mentor remark', 'remark', 36], ['Signed by', 'signedBy', 20],
  ], details.flatMap(t => t.logbook.map(l => ({
    teamCode: t.teamCode, week: day(l.weekStart), work: l.workDone, plan: l.nextPlan, blockers: l.blockers,
    status: l.status, remark: l.mentorRemark, signedBy: l.status === 'SIGNED' ? l.signedByName : '',
  }))));

  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="captrack_report_${Date.now()}.xlsx"`,
  });
  await wb.xlsx.write(res);
  res.end();
});

module.exports = router;
