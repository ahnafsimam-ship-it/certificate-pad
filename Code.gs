/**
 * Certificate Pad - Google Apps Script backend
 * Install:
 * 1) In Apps Script > Project Settings > Script Properties add:
 *    CERTPAD_SYNC_PASSWORD = your own long unique password
 * 2) Deploy as Web app: Execute as Me; Who has access: Anyone
 * 3) Update deployment to a NEW VERSION.
 *
 * Do not put the password in GitHub or share it in chat.
 */
const DATA_FOLDER_NAME = 'NLRC-Data';
const PASSWORD_PROPERTY = 'CERTPAD_SYNC_PASSWORD';

function getPassword_() {
  return PropertiesService.getScriptProperties().getProperty(PASSWORD_PROPERTY) || '';
}

function folder_() {
  const it = DriveApp.getFoldersByName(DATA_FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(DATA_FOLDER_NAME);
}

function file_(name) {
  const it = folder_().getFilesByName(name);
  return it.hasNext() ? it.next() : null;
}

function loadRecords_() {
  const f = file_('records.json');
  if (!f) return [];
  try {
    const data = JSON.parse(f.getBlob().getDataAsString('UTF-8'));
    return Array.isArray(data) ? data : [];
  } catch (err) {
    throw new Error('records_json_invalid');
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const req = JSON.parse(e && e.postData && e.postData.contents || '{}');
    const password = getPassword_();
    if (!password) return json_({ok:false, error:'password_not_configured'});
    if (!req.key || req.key !== password) return json_({ok:false, error:'key'});

    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      if (req.pdf) {
        if (!/^[0-9A-F]{10}$/.test(String(req.id || ''))) {
          return json_({ok:false, error:'id'});
        }
        const old = file_(req.id + '.pdf');
        if (old) old.setTrashed(true);
        const blob = Utilities.newBlob(
          Utilities.base64Decode(req.pdf),
          'application/pdf',
          req.id + '.pdf'
        );
        const created = folder_().createFile(blob);
        created.setDescription(String(req.name || 'Certificate'));
        // Keep PDFs private by default. Verification endpoint can be adjusted separately.
        return json_({ok:true});
      }

      if (!Array.isArray(req.records)) return json_({ok:false, error:'records'});
      const byId = {};
      loadRecords_().concat(req.records).forEach(r => {
        if (!r || !r.draftId || !r.savedAt) return;
        const prior = byId[r.draftId];
        if (!prior || String(r.savedAt) > String(prior.savedAt)) byId[r.draftId] = r;
      });
      const merged = Object.keys(byId).map(k => byId[k]);
      const content = JSON.stringify(merged);
      const dataFile = file_('records.json');
      if (dataFile) dataFile.setContent(content);
      else folder_().createFile('records.json', content);
      return json_({ok:true, records:merged});
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ok:false, error:String(err && err.message || 'server_error')});
  }
}

function doGet(e) {
  // Health check only. Certificate verification page behavior is intentionally
  // not overwritten by this sync endpoint in this patch.
  const id = String(e && e.parameter && e.parameter.v || '');
  if (!id) return HtmlService.createHtmlOutput(
    '<p>Certificate Pad sync endpoint is running.</p>'
  ).setTitle('Certificate Pad');
  const record = loadRecords_().find(r => r.draftId === id);
  const pdf = /^[0-9A-F]{10}$/.test(id) && record && !record.deleted ? file_(id + '.pdf') : null;
  const body = pdf
    ? '<iframe src="https://drive.google.com/file/d/' + pdf.getId() + '/preview" style="width:100%;height:85vh;border:0"></iframe><h2 style="color:#0b7a4b">This Certificate is Valid.</h2>'
    : '<h2 style="color:#b91c1c">Certificate not found.</h2>';
  return HtmlService.createHtmlOutput('<div style="font-family:sans-serif;text-align:center">' + body + '</div>')
    .setTitle('NLRC').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
