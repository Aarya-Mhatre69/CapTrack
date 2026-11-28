// With DEMO_MODE=true (a public demo with published logins), block the actions that would let one
// visitor lock everyone else out, or upload files for strangers to download.
const BLOCKED = [
  ['PUT', /^\/me\/password$/],
  ['POST', /^\/coordinator\/(teams|mentors)\/[^/]+\/reset-password$/],
  ['POST', /^\/student\/submissions$/],
  ['POST', /^\/auth\/register\/(mentor|coordinator)$/],
  ['PUT', /^\/coordinator\/mentors\/[^/]+$/, body => body?.disabled === true],
];

module.exports = (req, res, next) => {
  if (process.env.DEMO_MODE !== 'true') return next();
  const route = req.path.replace(/\/+$/, '').toLowerCase();
  const blocked = BLOCKED.some(([method, pattern, when]) =>
    req.method === method && pattern.test(route) && (!when || when(req.body)));
  return blocked ? res.status(403).json({ error: 'This action is turned off in the public demo.' }) : next();
};
