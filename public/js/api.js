import { state } from './state.js';

/** Same-origin JSON client; cookies identify the session and CSRF protects writes. */
export async function api(path, options = {}) {
  let res;
  try {
    res = await fetch('/api' + path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': state.csrf,
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error(
      'Unable to reach NexaBank. Check that the local server is running and try again.',
    );
  }
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error('NexaBank returned an unreadable response. Please try again.');
  }
  if (!res.ok) {
    if (res.status === 401 && state.user) {
      state.user = null;
      state.csrf = '';
      location.hash = 'login';
    }
    throw Object.assign(new Error(data.error || 'Unable to complete this request.'), {
      status: res.status,
    });
  }
  return data;
}
