const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['student', 'mentor', 'coordinator'], required: true },
  department: String,
  expertise: String,
  // Self-registered mentors start unapproved. Records created before this field count as approved.
  approved: { type: Boolean, default: true },
  disabled: { type: Boolean, default: false },
  maxTeams: { type: Number, default: 6 },
  tokenVersion: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
