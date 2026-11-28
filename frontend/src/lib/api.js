export const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

let onUnauthorized = () => {};
export const setUnauthorizedHandler = fn => { onUnauthorized = fn; };

async function send(path, { method = 'GET', body, token = localStorage.getItem('token') } = {}) {
  const isForm = body instanceof FormData;
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body && !isForm && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && !isForm ? JSON.stringify(body) : body,
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    // A 401 on a signed-in request ends the session; on the sign-in form it is just a wrong password.
    // A late 401 for an old token (e.g. just after a password change) must not end the new session.
    if (res.status === 401 && token && token === localStorage.getItem('token') && !path.startsWith('/auth/')) onUnauthorized();
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return res;
}

const json = async (path, options) => (await send(path, options)).json();

export const api = {
  get: path => json(path),
  post: (path, body = {}) => json(path, { method: 'POST', body }),
  put: (path, body = {}) => json(path, { method: 'PUT', body }),
  delete: path => json(path, { method: 'DELETE' }),
  // Files are private, so they are fetched with the session token and then saved.
  async download(path, filename) {
    const blob = await (await send(path)).blob();
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
