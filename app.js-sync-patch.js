/*
PATCH FOR app.js — replace the existing functions passKey(), cloud(), sync()
(the block beginning around line 585) with this code.

This fixes the confusing case where CLOUD_URL is missing: it now reports that
configuration problem separately, and if there is no saved key it always asks
for one when the user presses "এখনই সিঙ্ক করুন".
*/

function passKey(ask) {
  let key = store.get('certpad.key');
  if (!key && ask) {
    key = window.prompt('সিঙ্ক পাসওয়ার্ড দিন') || '';
    if (key.trim()) {
      key = key.trim();
      store.set('certpad.key', key);
    }
  }
  return key || '';
}

async function cloud(body) {
  if (typeof CLOUD_URL === 'undefined' || !CLOUD_URL) {
    throw new Error('cloud_url_missing');
  }
  const key = passKey(false);
  if (!key) throw new Error('password_missing');

  const res = await fetch(CLOUD_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ key, ...body })
  });
  const out = await res.json();
  if (!out.ok) {
    if (out.error === 'key') store.del('certpad.key');
    throw new Error(out.error || 'sync_failed');
  }
  return out;
}

async function sync(manual) {
  if (typeof CLOUD_URL === 'undefined' || !CLOUD_URL) {
    if (manual) toast('config.js লোড হয়নি অথবা CLOUD_URL খালি।', true);
    return;
  }

  if (manual && !passKey(true)) {
    toast('পাসওয়ার্ড না দেওয়ায় সিঙ্ক বন্ধ হয়েছে।', true);
    return;
  }

  try {
    const out = await cloud({ records: allRecords() });
    putRecords(out.records);
    updateStats();
    if (location.hash === '#files') listFiles();
    if (location.hash === '#daily') listDay();
    if (manual) toast('সিঙ্ক সম্পন্ন হয়েছে।');
  } catch (err) {
    console.error('Certificate Pad sync error:', err);
    const message = err.message === 'key'
      ? 'পাসওয়ার্ড ভুল। আবার সঠিক পাসওয়ার্ড দিন।'
      : err.message === 'password_not_configured'
        ? 'Apps Script-এ পাসওয়ার্ড সেট করা হয়নি।'
        : err.message === 'cloud_url_missing'
          ? 'config.js থেকে Cloud URL পাওয়া যায়নি।'
          : 'সিঙ্ক হয়নি। ইন্টারনেট, পাসওয়ার্ড ও Apps Script deployment পরীক্ষা করুন।';
    if (manual) toast(message, true);
  }
}
