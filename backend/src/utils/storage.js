// Where uploaded PDFs live.
//   disk    a folder (UPLOAD_DIR); the default for a normal server
//   gridfs  inside MongoDB; the default on serverless hosts, whose disks are temporary
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { UPLOAD_DIR } = require('../config');

const useGridFs = () => (process.env.FILE_STORAGE || (process.env.VERCEL ? 'gridfs' : 'disk')) === 'gridfs';
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'uploads' });
const diskPath = name => path.join(UPLOAD_DIR, path.basename(name));

async function put(name, buffer) {
  if (!useGridFs()) {
    await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
    return fs.promises.writeFile(diskPath(name), buffer);
  }
  return new Promise((resolve, reject) => {
    bucket().openUploadStream(name).on('error', reject).on('finish', resolve).end(buffer);
  });
}

async function remove(name) {
  if (!useGridFs()) return fs.promises.unlink(diskPath(name)).catch(() => {});
  const files = await bucket().find({ filename: name }).toArray();
  return Promise.all(files.map(f => bucket().delete(f._id)));
}

// Resolves to a readable stream, or null if the file is gone. Records made before GridFS stay on disk.
async function open(name) {
  if (useGridFs() && (await bucket().find({ filename: name }).limit(1).toArray()).length) {
    return bucket().openDownloadStreamByName(name);
  }
  return fs.existsSync(diskPath(name)) ? fs.createReadStream(diskPath(name)) : null;
}

module.exports = { useGridFs, put, remove, open };
