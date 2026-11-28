const crypto = require('crypto');
const bcrypt = require('bcryptjs');

// No look-alike characters: these passwords get copied from a screen by hand.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
const generatePassword = (length = 12) =>
  Array.from({ length }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');

const hashPassword = p => bcrypt.hash(p, 10);

// Sets a new password and signs out every existing session for the account.
async function setPassword(doc, field, password) {
  doc[field] = await hashPassword(password);
  doc.tokenVersion = (doc.tokenVersion || 0) + 1;
  await doc.save();
}

module.exports = { generatePassword, hashPassword, setPassword };
