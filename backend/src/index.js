require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const { checkEnv } = require('./config');
const { errorHandler } = require('./utils/http');

const app = express();
const PORT = process.env.PORT || 5000;
const production = process.env.NODE_ENV === 'production';

// Behind Render (or any reverse proxy) the client address arrives in X-Forwarded-For.
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? (production ? 1 : 0)));

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', exposedHeaders: ['Content-Disposition'] }));

// A whole college can share one public address, so limits are per signed-in session where possible,
// and sign-in limits count only failures against one account.
const limiter = options => rateLimit({
  windowMs: 15 * 60 * 1000, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a few minutes and try again.' },
  ...options,
});
const { ipKeyGenerator } = rateLimit;
const sessionKey = req => req.headers.authorization || ipKeyGenerator(req.ip);
const accountKey = req => `${ipKeyGenerator(req.ip)}|${String(req.body?.email || req.body?.teamCode || '').toLowerCase().slice(0, 100)}`;

app.use('/api', express.json({ limit: '200kb' }), mongoSanitize());
// A per-address ceiling as well, because the session key is whatever the caller sends.
app.use('/api', limiter({ limit: Number(process.env.RATE_LIMIT_PER_IP) || 20000 }));
app.use('/api', limiter({ limit: 900, keyGenerator: sessionKey }));
app.use('/api/auth/login', limiter({ limit: 10, skipSuccessfulRequests: true, keyGenerator: accountKey }));
app.use('/api/auth/login', limiter({ limit: 300, skipSuccessfulRequests: true }));
app.use('/api/auth/register', limiter({ windowMs: 60 * 60 * 1000, limit: 200 }));
app.use('/api/auth/register/coordinator', limiter({ limit: 10, skipSuccessfulRequests: true }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api', require('./middleware/demoGuard'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/student', require('./routes/student'));
app.use('/api/mentor', require('./routes/mentor'));
app.use('/api/coordinator', require('./routes/coordinator'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api', require('./routes/shared'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Uploaded reports are deliberately not served statically; see GET /api/submissions/:id/files/:index.
// On Vercel the static site is served by Vercel itself.
if (production && !process.env.VERCEL) {
  const buildPath = path.join(__dirname, '../../frontend/build');
  app.use(helmet.contentSecurityPolicy({
    directives: {
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
    },
  }), express.static(buildPath));
  app.get('*', (req, res) => res.sendFile(path.join(buildPath, 'index.html')));
}

app.use(errorHandler);

async function start() {
  checkEnv();
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

if (require.main === module) {
  start().catch(err => { console.error(err.message || err); process.exit(1); });
}

module.exports = app;
