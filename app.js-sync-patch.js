function passKey(ask) {
  let key = store.get('certpad.key') || '';
  if (!key && ask) {
    key = window.prompt('সিঙ্ক পাসওয়ার্ড দিন') || '';
    key = key.trim();
    if (key) store.set('certpad.key', key);
  }
  return key;
}