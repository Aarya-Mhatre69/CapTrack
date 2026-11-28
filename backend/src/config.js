// Fail fast on unsafe configuration instead of running an official system with guessable secrets.
const path = require('path');

const PLACEHOLDERS = ['replace-with-a-secure-random-secret-min-32-chars', 'your-institution-master-key'];

function checkEnv() {
  const problems = [];
  const weak = [];
  const secret = process.env.JWT_SECRET || '';
  if (!process.env.MONGODB_URI) problems.push('MONGODB_URI is not set');
  if (!secret) problems.push('JWT_SECRET is not set');
  else if (secret.length < 32 || PLACEHOLDERS.includes(secret)) weak.push('JWT_SECRET must be a random string of at least 32 characters');
  if (PLACEHOLDERS.includes(process.env.INSTITUTION_MASTER_KEY)) weak.push('INSTITUTION_MASTER_KEY is still the example value');

  if (process.env.NODE_ENV === 'production') problems.push(...weak);
  else weak.forEach(w => console.warn(`[config] warning: ${w}`));
  if (problems.length) throw new Error(`Invalid configuration:\n - ${problems.join('\n - ')}`);
}

// Point UPLOAD_DIR at a persistent disk in production, or files vanish on redeploy.
const UPLOAD_DIR = process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.join(__dirname, '../uploads');

module.exports = { checkEnv, UPLOAD_DIR, PLACEHOLDERS };
