const Notification = require('../models/Notification');

// Best-effort, like the audit log: a failed notification must never fail the action.
async function notify(recipients, { title, body = '', link = '' }) {
  const ids = [].concat(recipients).filter(Boolean);
  if (!ids.length) return;
  try {
    await Notification.insertMany(ids.map(recipient => ({ recipient, title, body: body.slice(0, 300), link })));
  } catch (err) {
    console.error('[Notify] failed:', err.message);
  }
}

module.exports = notify;
