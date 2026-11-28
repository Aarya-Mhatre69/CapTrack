const express = require('express');

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; this.expose = true; }
}
const fail = (status, message) => { throw new HttpError(status, message); };

// Express 4 does not catch rejected promises: an unwrapped async throw kills the process.
const wrap = fn => (req, res, next) => {
  try { return Promise.resolve(fn(req, res, next)).catch(next); } catch (err) { return next(err); }
};

function safeRouter() {
  const router = express.Router();
  for (const method of ['get', 'post', 'put', 'delete']) {
    const original = router[method].bind(router);
    router[method] = (route, ...handlers) => original(route, ...handlers.map(wrap));
  }
  return router;
}

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (res.headersSent) return res.destroy();
  if (err.expose && err.status) return res.status(err.status).json({ error: err.message });
  if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid identifier' });
  if (err.name === 'ValidationError') return res.status(422).json({ error: err.message });
  if (err.code === 11000) return res.status(409).json({ error: 'That record already exists' });
  console.error(err);
  return res.status(500).json({ error: 'Server error' });
}

module.exports = { safeRouter, wrap, fail, errorHandler };
