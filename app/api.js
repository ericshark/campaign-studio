export async function request(path, options = {}) {
  let response;
  try {
    response = await fetch('/api' + path, {
      ...options,
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error('Couldn’t reach the local server. Check that it’s running and try again.');
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The local server returned an unexpected response. Restart the app and try again.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'The local app could not complete this request.');
  return data;
}

export function projectLink(id, step = '', section = '') {
  return '#project/' + [id, step, section].filter(Boolean).map(encodeURIComponent).join('/');
}

export function exportLink(id) {
  return '/api/projects/' + encodeURIComponent(id) + '/export';
}
