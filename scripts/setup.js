// First-run setup: creates local config files for a demo install. Existing files are never touched.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const secret = bytes => crypto.randomBytes(bytes).toString('hex');

const files = {
  'backend/.env': [
    'MONGODB_URI=mongodb://127.0.0.1:27017/captrack',
    `JWT_SECRET=${secret(32)}`,
    'JWT_EXPIRES_IN=7d',
    'PORT=5000',
    'NODE_ENV=development',
    'FRONTEND_URL=http://localhost:3000',
    `INSTITUTION_MASTER_KEY=${secret(12)}`,
  ],
  'frontend/.env': [
    'REACT_APP_API_URL=http://localhost:5000/api',
    '# One-click demo logins. Remove this line on a real installation.',
    'REACT_APP_DEMO=true',
  ],
};

for (const [name, lines] of Object.entries(files)) {
  try {
    fs.writeFileSync(path.join(root, name), `${lines.join('\n')}\n`, { flag: 'wx' });
    console.log(`created ${name}`);
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    console.log(`kept your existing ${name}`);
  }
}
console.log('\nNext: start MongoDB, then  npm run seed  and  npm run dev');
