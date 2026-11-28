// Vercel serverless entry: the same Express app, with one MongoDB connection reused between requests.
const mongoose = require('../backend/node_modules/mongoose');
const app = require('../backend/src/index');
const { checkEnv } = require('../backend/src/config');

let ready;
function connect() {
  if (!ready) {
    ready = Promise.resolve()
      .then(checkEnv)
      .then(() => mongoose.connect(process.env.MONGODB_URI, { maxPoolSize: 5 }))
      .catch(err => { ready = null; throw err; });
  }
  return ready;
}

module.exports = async (req, res) => {
  try {
    await connect();
  } catch (err) {
    console.error(err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'The database is not reachable. Check the server configuration.' }));
  }
  return app(req, res);
};
