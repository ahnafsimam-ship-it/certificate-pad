const PASSWORD = 'এখানে-আপনার-কঠিন-পাসওয়ার্ড';

function folder() {
  const it = DriveApp.getFoldersByName('NLRC-Data');
  return it.hasNext() ? it.next() : DriveApp.createFolder('NLRC-Data');
}
function file(name) {
  const it = folder().getFilesByName(name);
  return it.hasNext() ? it.next() : null;
}
function load() {
  const f = file('records.json');
  return f ? JSON.parse(f.getBlob().getDataAsString()) : [];
}
function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) {
  const req = JSON.parse(e.postData.contents);
  if (req.key !== PASSWORD) return json({ ok: false, error: 'key' });
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (req.pdf) {
      if (!/^[0-9A-F]{10}$/.test(req.id)) return json({ ok: false, error: 'id' });
      const old = file(req.id + '.pdf');
      if (old) old.setTrashed(true);
      const f = folder().createFile(Utilities.newBlob(Utilities.base64Decode(req.pdf), 'application/pdf', req.id + '.pdf'));
      f.setDescription(req.name);
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return json({ ok: true });
    }
    const map = {};
    load().concat(req.records).forEach(r => {
      if (!map[r.draftId] || r.savedAt > map[r.draftId].savedAt) map[r.draftId] = r;
    });
    const records = Object.keys(map).map(k => map[k]);
    const text = JSON.stringify(records);
    const f = file('records.json');
    if (f) f.setContent(text); else folder().createFile('records.json', text);
    return json({ ok: true, records: records });
  } finally {
    lock.releaseLock();
  }
}
function doGet(e) {
  const id = String(e.parameter.v || '');
  const r = load().filter(x => x.draftId === id && !x.deleted)[0];
  const esc = t => String(t || '').replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  const body = r
    ? '<p>রেফারেন্স নং: ' + esc(r.data.ref) + '</p><p>নাম: ' + esc(r.data.name) + '</p><p>পিতার নাম: ' + esc(r.data.father) + '</p><p>মাতার নাম: ' + esc(r.data.mother) + '</p><h2 style="color:#0b7a4b">This is a Valid Certificate.</h2>'
    : '<h2 style="color:#b91c1c">Certificate not found.</h2>';
  return HtmlService.createHtmlOutput('<div style="font-family:\'Times New Roman\',serif;color:#000;text-align:center;font-size:20px">' + body + '</div>')
    .setTitle('NLRC').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
