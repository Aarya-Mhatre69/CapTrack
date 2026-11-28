const Joi = require('joi');

// Replaces req.body with the validated value, so handlers only ever see known, correctly typed fields.
const validate = schema => (req, res, next) => {
  const { error, value } = schema.validate(req.body || {}, { abortEarly: false, stripUnknown: true });
  if (error) return res.status(422).json({ error: error.details.map(d => d.message.replace(/"/g, '')).join('; ') });
  req.body = value;
  return next();
};

const id = Joi.string().hex().length(24);
const text = max => Joi.string().trim().max(max);
const required = max => text(max).min(1).required();
const optional = max => text(max).allow('');
const roll = Joi.string().trim().pattern(/^\d{7}$/).messages({ 'string.pattern.base': 'Roll number must be exactly 7 digits' });
const cgpi = Joi.number().min(0).max(10).empty('').default(0);
const newPassword = Joi.string().min(8).max(72).required();
const email = Joi.string().trim().lowercase().email().required();
const date = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).message('Dates must use the YYYY-MM-DD format');
const taskStatus = Joi.string().valid('TODO', 'IN_PROGRESS', 'REVIEW', 'DONE');

const member = Joi.object({
  name: required(80), rollNumber: roll.allow('').default(''), cgpi, division: optional(10).default(''),
});

const registration = {
  leaderName: text(80).min(2).required(),
  leaderCgpi: cgpi,
  leaderDepartment: optional(100).default(''),
  leaderDivision: optional(10).default(''),
  type: Joi.string().valid('Internal', 'External').default('Internal'),
  requestedMentorId: id.allow('', null).default(null),
  members: Joi.array().items(member).max(4).default([]),
};

const taskFields = {
  description: optional(1000),
  priority: Joi.string().valid('LOW', 'MEDIUM', 'HIGH'),
  assignedTo: optional(80),
  dueDate: date.allow('', null),
};

const schemas = {
  teamLogin: Joi.object({ teamCode: required(20), password: Joi.string().max(100).required() }),
  userLogin: Joi.object({ email, password: Joi.string().max(100).required() }),
  teamRegister: Joi.object({ ...registration, leaderRollNumber: roll.required() }),
  teamResubmit: Joi.object(registration),
  mentorRegister: Joi.object({
    name: text(80).min(2).required(), email, password: newPassword,
    department: optional(100), expertise: optional(200),
  }),
  coordinatorRegister: Joi.object({
    name: text(80).min(2).required(), email, password: newPassword,
    department: optional(100), institutionKey: Joi.string().max(200).required(),
  }),
  changePassword: Joi.object({ currentPassword: Joi.string().max(100).required(), newPassword }),

  project: Joi.object({ title: required(200), description: optional(5000).default('') }),
  reason: Joi.object({ reason: optional(500).default('') }),
  assign: Joi.object({ mentorId: id.allow('', null).required() }),
  mentorSettings: Joi.object({
    approved: Joi.boolean(), disabled: Joi.boolean(), maxTeams: Joi.number().integer().min(0).max(100),
  }).min(1),

  milestoneCreate: Joi.object({
    title: text(200).min(2).required(), description: optional(2000).default(''),
    deadline: date.required(), teamIds: Joi.array().items(id).min(1).max(1000).unique().required(),
  }),
  milestoneUpdate: Joi.object({
    title: text(200).min(2), description: optional(2000), deadline: date,
    status: Joi.string().valid('PENDING', 'SUBMITTED', 'APPROVED', 'REJECTED'),
  }).min(1),

  review: Joi.object({
    comment: required(3000), approved: Joi.boolean().allow(null).default(null),
    submissionId: id, milestoneId: id,
  }).xor('submissionId', 'milestoneId'),

  comment: Joi.object({ body: required(2000) }),
  announcement: Joi.object({
    title: text(200).min(2).required(), content: required(5000),
    priority: Joi.string().valid('NORMAL', 'HIGH', 'BROADCAST').default('NORMAL'),
  }),
  phase: Joi.object({ currentPhase: Joi.number().integer().min(0).max(3).required() }),

  taskCreate: Joi.object({ title: required(200), status: taskStatus, ...taskFields }),
  taskUpdate: Joi.object({ title: text(200).min(1), ...taskFields }).min(1),
  taskReorder: Joi.object({ status: taskStatus.required(), ids: Joi.array().items(id).min(1).max(500).unique().required() }),

  logEntry: Joi.object({
    weekOf: date.required(), workDone: text(4000).min(10).required(),
    nextPlan: required(2000), blockers: optional(2000).default(''),
  }),
  logSign: Joi.object({ action: Joi.string().valid('SIGN', 'RETURN').required(), remark: optional(1000).default('') }),

  rubric: Joi.object({
    name: text(100).min(2).required(),
    criteria: Joi.array().min(1).max(12).required().items(Joi.object({
      name: required(100), maxMarks: Joi.number().integer().min(1).max(100).required(),
    })),
    open: Joi.boolean().default(true),
  }),
  evaluation: Joi.object({
    rubricId: id.required(), teamId: id.required(), remarks: optional(2000).default(''),
    published: Joi.boolean().default(false),
    scores: Joi.array().min(1).max(5).required().items(Joi.object({
      rollNumber: optional(20).default(''), name: required(80),
      marks: Joi.array().items(Joi.number().min(0).max(100)).required(),
    })),
  }),
};

module.exports = { validate, schemas };
