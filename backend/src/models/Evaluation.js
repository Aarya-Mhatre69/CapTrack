const mongoose = require('mongoose');

const evaluationSchema = new mongoose.Schema({
  rubricId: { type: mongoose.Schema.Types.ObjectId, ref: 'Rubric', required: true },
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
  // Snapshot of the rubric, so editing it later never rewrites marks already given.
  rubricName: String,
  criteria: [{ _id: false, name: String, maxMarks: Number }],
  scores: [{ _id: false, name: String, rollNumber: String, marks: [Number] }],
  remarks: { type: String, default: '' },
  published: { type: Boolean, default: false },
  evaluatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  evaluatorName: String,
}, { timestamps: true });

evaluationSchema.index({ rubricId: 1, teamId: 1 }, { unique: true });

module.exports = mongoose.model('Evaluation', evaluationSchema);
