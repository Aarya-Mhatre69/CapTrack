const mongoose = require('mongoose');

// One weekly logbook entry per team: the record of guide interactions.
const logEntrySchema = new mongoose.Schema({
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
  weekStart: { type: Date, required: true },
  workDone: { type: String, required: true },
  nextPlan: { type: String, required: true },
  blockers: { type: String, default: '' },
  status: { type: String, enum: ['SUBMITTED', 'SIGNED', 'RETURNED'], default: 'SUBMITTED' },
  mentorRemark: { type: String, default: '' },
  signedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  signedByName: { type: String, default: '' },
  signedAt: { type: Date, default: null },
}, { timestamps: true });

logEntrySchema.index({ teamId: 1, weekStart: 1 }, { unique: true });

module.exports = mongoose.model('LogEntry', logEntrySchema);
