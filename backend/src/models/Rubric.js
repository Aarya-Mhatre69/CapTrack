const mongoose = require('mongoose');

const rubricSchema = new mongoose.Schema({
  name: { type: String, required: true },
  criteria: [{ _id: false, name: String, maxMarks: Number }],
  open: { type: Boolean, default: true }, // mentors may grade while open
}, { timestamps: true });

module.exports = mongoose.model('Rubric', rubricSchema);
