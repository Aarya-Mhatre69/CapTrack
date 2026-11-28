const mongoose = require('mongoose');

const milestoneSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  deadline: { type: Date, required: true },
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
  setBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  // REJECTED means "changes requested": the team may upload a new version.
  status: { type: String, enum: ['PENDING', 'SUBMITTED', 'APPROVED', 'REJECTED'], default: 'PENDING' },
}, { timestamps: true });

milestoneSchema.index({ teamId: 1, deadline: 1 });

module.exports = mongoose.model('Milestone', milestoneSchema);
