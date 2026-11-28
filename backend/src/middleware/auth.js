const jwt = require('jsonwebtoken');
const Team = require('../models/Team');
const User = require('../models/User');
const { wrap, fail } = require('../utils/http');

const signToken = (type, doc) => jwt.sign(
  { type, id: String(doc._id), v: doc.tokenVersion || 0 },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
);

// The token only proves identity. Role, status and revocation are read from the database every time,
// so disabling an account or changing a password takes effect immediately.
const authenticate = wrap(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) fail(401, 'Unauthorized');
  let claims;
  try { claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }); }
  catch { fail(401, 'Invalid or expired token'); }

  const Model = claims.type === 'team' ? Team : User;
  const doc = await Model.findById(claims.id);
  if (!doc || (claims.v || 0) !== (doc.tokenVersion || 0)) fail(401, 'Session ended. Please sign in again.');
  if (claims.type !== 'team' && (doc.disabled || doc.approved === false)) fail(401, 'This account is not active.');

  req.auth = claims.type === 'team'
    ? { type: 'team', role: 'STUDENT', id: doc._id, name: doc.leader.name, teamCode: doc.teamUniqueId, doc }
    : { type: 'user', role: doc.role.toUpperCase(), id: doc._id, name: doc.name, doc };
  next();
});

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.auth?.role)) return res.status(403).json({ error: 'Forbidden' });
  return next();
};
const requireTeam = requireRole('STUDENT');

const requireActiveTeam = (req, res, next) => {
  if (req.auth.doc.status !== 'ACTIVE') {
    return res.status(403).json({ error: 'Your team must be activated by the coordinator first.' });
  }
  return next();
};

module.exports = { signToken, authenticate, requireRole, requireTeam, requireActiveTeam };
