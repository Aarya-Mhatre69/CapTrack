const PhaseConfig = require('../models/PhaseConfig');

const DEFAULT_PHASES = [
  { number: 0, name: 'Pre-Launch', description: 'Teams are registering and choosing mentors.' },
  { number: 1, name: 'Phase 1 – Synopsis', description: 'Teams submit project synopsis documents.' },
  { number: 2, name: 'Phase 2 – Mid-Term', description: 'Mid-term review and progress evaluation.' },
  { number: 3, name: 'Phase 3 – Final', description: 'Final submissions and presentations.' },
];

const loadConfig = async () =>
  (await PhaseConfig.findOne()) || PhaseConfig.create({ currentPhase: 0, phases: DEFAULT_PHASES });

const phaseResponse = config => ({
  currentPhase: config.currentPhase,
  phases: config.phases.map(p => ({ number: p.number, name: p.name, description: p.description })),
  updatedAt: config.updatedAt,
});

module.exports = { loadConfig, phaseResponse };
