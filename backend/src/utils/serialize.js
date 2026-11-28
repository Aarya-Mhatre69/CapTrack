const mentorRef = m => (m && m.name ? { id: m._id, name: m.name, email: m.email, department: m.department } : null);

// One team shape for every role, so the frontend never meets mismatched field names.
function team(t) {
  return {
    id: t._id,
    teamCode: t.teamUniqueId,
    rollNumber: t.rollNumber,
    leader: t.leader,
    leaderName: t.leader.name,
    members: t.members,
    projectTitle: t.projectTitle || '',
    projectDescription: t.projectDescription || '',
    type: t.type,
    status: t.status,
    rejectionReason: t.rejectionReason,
    mentor: mentorRef(t.mentorId),
    mentorId: t.mentorId?._id || t.mentorId || null,
    requestedMentor: mentorRef(t.requestedMentorId),
    requestedMentorId: t.requestedMentorId?._id || t.requestedMentorId || null,
    mentorApprovedAt: t.mentorApprovedAt,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

const review = f => ({
  id: f._id, comment: f.comment, approved: f.approved, createdAt: f.createdAt,
  mentor: f.mentorId?.name ? { id: f.mentorId._id, name: f.mentorId.name } : null,
});

const submission = (s, reviews = []) => ({
  id: s._id,
  teamId: s.teamId,
  title: s.title,
  description: s.description,
  milestoneId: s.milestoneId?._id || s.milestoneId || null,
  milestoneName: s.milestoneId?.title || null,
  // Disk names and paths stay private; files are fetched by index through an authorised route.
  files: (s.files || []).map((f, index) => ({ index, filename: f.filename, size: f.size })),
  version: s.version || 1,
  isLate: !!s.isLate,
  createdAt: s.createdAt,
  reviews,
});

const milestone = (m, reviews = []) => ({
  id: m._id, title: m.title, description: m.description || '', deadline: m.deadline,
  status: m.status, teamId: m.teamId?._id || m.teamId, createdAt: m.createdAt, reviews,
});

const announcement = a => ({
  id: a._id, title: a.title, content: a.content, priority: a.priority,
  createdAt: a.createdAt, postedBy: a.postedBy?.name || null,
});

const comment = c => ({ id: c._id, body: c.body, authorName: c.authorName, authorType: c.authorType, createdAt: c.createdAt });

const task = t => ({
  id: t._id, title: t.title, description: t.description, status: t.status, priority: t.priority,
  assignedTo: t.assignedTo, dueDate: t.dueDate, order: t.order, createdAt: t.createdAt,
});

const logEntry = e => ({
  id: e._id, teamId: e.teamId, weekStart: e.weekStart, workDone: e.workDone, nextPlan: e.nextPlan,
  blockers: e.blockers, status: e.status, mentorRemark: e.mentorRemark,
  signedByName: e.signedByName, signedAt: e.signedAt, updatedAt: e.updatedAt,
});

const evaluation = e => ({
  id: e._id, teamId: e.teamId, rubricId: e.rubricId, rubricName: e.rubricName,
  criteria: e.criteria, scores: e.scores, remarks: e.remarks, published: e.published,
  evaluatorName: e.evaluatorName, updatedAt: e.updatedAt,
});

const rubric = r => ({ id: r._id, name: r.name, criteria: r.criteria, open: r.open, createdAt: r.createdAt });

const user = u => ({
  id: u._id, name: u.name, email: u.email, role: u.role.toUpperCase(),
  department: u.department, expertise: u.expertise,
});

module.exports = { team, review, submission, milestone, announcement, comment, task, logEntry, evaluation, rubric, user };
