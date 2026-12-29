async function cloud(body) {
  if (typeof CLOUD_URL === 'undefined' || !CLOUD_URL) {
    throw new Error('cloud_url_missing');
  }

  const key = passKey(false);
  if (!key) throw new Error('password_missing');

  const res = await fetch(CLOUD_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify({ key, ...body })
  });

  if (!res.ok) throw new Error('http_' + res.status);

  const out = await res.json();

  if (!out.ok) {
    if (out.error === 'key') store.del('certpad.key');
    throw new Error(out.error || 'sync_failed');
  }

  return out;
}