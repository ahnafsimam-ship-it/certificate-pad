'use strict';
const $ = id => document.getElementById(id);
const form = $('form'), settingsForm = $('settings'), page = $('page');
const KEY_SETTINGS = 'certpad.settings', KEY_FORM = 'certpad.form', KEY_IMG = 'certpad.img.', KEY_RECORDS = 'certpad.records';
const WATERMARK = 'খসড়া / অনুমোদনের জন্য';

const DEFAULTS = {
  orgName: 'NON LOCAL RELIEF COMMITTEE',
  orgSub: 'UNDER THE SECRETARY, MINISTRY OF LOCAL. GOVERNMENT, DHAKA BANGLADESH',
  orgAddress: 'Zone #A, Ganeve Camp, Mohammadpur, Dhaka-1207, Mobile: 01996-851965',
  title: 'চেয়ারম্যান সার্টিফিকেট',
  committee: 'নন লোকাল রিলিফ কমিটি (এন.এল. আর. সি)',
  committeeAddress: 'ব্লক-আই, সেক্টর নং-০৯, জেনেভা ক্যাম্প, মোহাম্মদপুর, ঢাকা-১২০৭।',
  applies: '(শুধুমাত্র ক্যাম্পের বসবাস কারীর জন্য প্রযোজ্য)',
  subtitle: 'প্রত্যয়ন পত্র',
  template: `এই মর্মে প্রত্যয়ন করা যাইতেছে যে, {নাম}, জন্মতারিখঃ {জন্মতারিখ}, {পরিচয়}, পিতার নামঃ {পিতার নাম}, মাতার নামঃ {মাতার নাম}, বর্তমান ও স্থায়ী ঠিকানাঃ {ঠিকানা}। {বাসিন্দা} {পরিবার} {চরিত্র}

আমি তাহার সর্বাঙ্গীন মঙ্গল ও উন্নতি কামনা করি।

বিঃদ্রঃ ভবিষ্যতে প্রদত্ত সনদের তথ্যে কোনরূপ গরমিল/ভুলত্রুটি পরিলক্ষিত হলে এই সনদপত্র সরাসরি বাতিল বলে গণ্য হবে। এর জন্য সনদ প্রদানকারী কর্তৃপক্ষকে দায়ী করা যাবে না।`,
  resident: 'তিনি জেনেভা ক্যাম্পের বসবাসকারী ও বাসিন্দা।',
  family: 'তিনি সম্ভ্রান্ত মুসলিম পরিবারে জন্ম গ্রহণ করিয়াছেন।',
  character: 'আমার জানামতে তাহার স্বভাব চরিত্র ভালো ও নৈতিক চরিত্র সন্তোষজনক। তিনি সমাজ, আইন-শৃঙ্খলা কিংবা রাষ্ট্র বিরোধী কোন কার্যকলাপে জড়িত নহেন।',
  fontSize: 15.5, margin: 36, headerGap: 0, headerSpace: 180,
  custom: {},
  border: true, qr: true, watermark: false, qrPos: 'bottom', verifyUrl: '',
};

/* ---- নিরাপদ local storage ---- */
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* storage বন্ধ */ } },
};
const parse = s => { try { return JSON.parse(s) || {}; } catch { return {}; } };

const stored = parse(store.get(KEY_SETTINGS));
if (stored.addrVersion !== 3) { delete stored.orgAddress; delete stored.committeeAddress; } // পুরনো ঠিকানা বাদ
let settings = { ...DEFAULTS, ...stored, addrVersion: 3 };
let draftId = newId(), zoom = 0, qrObject = null;

function newId() {
  return [...crypto.getRandomValues(new Uint8Array(5))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function toast(text, bad = false) {
  const t = $('toast');
  t.textContent = text;
  t.className = bad ? 'bad' : '';
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, bad ? 7000 : 3500);
}

function values() {
  const v = {};
  for (const el of form.elements) if (el.name) v[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim();
  return v;
}

const bnDigits = s => s.replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/* ---- Preview ---- */
const isApply = () => location.hash === '#apply';
const typeOf = id => CERT_TYPES.find(t => t.id === id) || CERT_TYPES[0];
const currentType = () => form.elements.type.value || 'prottoyon';
/* শিরোনাম/উপ-শিরোনাম/template: সেবা অনুযায়ী; প্রত্যয়ন পত্র আগের সেটিংসই ব্যবহার করে */
function typeText(key, id = currentType()) {
  if (id === 'prottoyon') return settings[key];
  return settings.custom?.[id]?.[key] ?? typeOf(id)[key] ?? settings[key];
}
function heirList(v) {
  const list = parse(v.heirs);
  return Array.isArray(list) ? list.filter(h => h.name?.trim()) : [];
}
function paragraph(text) {
  const p = document.createElement('p');
  p.textContent = text;
  return p;
}
function heirTable(v) {
  const table = document.createElement('table');
  const row = (cells, tag) => {
    const tr = table.insertRow();
    for (const c of cells) {
      const cell = document.createElement(tag);
      cell.textContent = c;
      cell.dataset.pdf = 'frame';
      tr.append(cell);
    }
  };
  const n = bnDigits;
  row(['ক্রমিক', 'ওয়ারিশের নাম', 'সম্পর্ক', 'বয়স'], 'th');
  const heirs = heirList(v);
  (heirs.length ? heirs : [{ name: '__________' }]).forEach((h, i) => row([n(String(i + 1)), h.name, h.relation || '', n(h.age || '')], 'td'));
  return table;
}

function body(v) {
  const address = [
    ['বাসা/হোল্ডিংঃ ', v.house], ['ব্লক/রাস্তাঃ ', v.block], ['গ্রাম/মহল্লাঃ ', v.village],
    ['ডাকঘরঃ ', v.post], ['থানা/উপজেলাঃ ', v.thana], ['জেলাঃ ', v.district],
  ].filter(([, x]) => x).map(([l, x]) => l + bnDigits(x)).join(', ');
  const idLabel = v.idType === 'brn' ? 'জন্মনিবন্ধন নং' : 'জাতীয় পরিচয়পত্র নং';
  const n = bnDigits; // সনদের লেখার সব সংখ্যা বাংলায়
  const count = heirList(v).length;
  const map = {
    'নাম': v.name, 'জন্মতারিখ': n(formatDate(v.dob)),
    'পরিচয়': `${idLabel}ঃ ${n(v.idNo) || '__________'}`,
    'পিতার নাম': v.father, 'মাতার নাম': v.mother, 'ঠিকানা': address,
    'বাসিন্দা': v.okResident ? settings.resident : '',
    'পরিবার': v.okFamily ? settings.family : '',
    'চরিত্র': v.okCharacter ? settings.character : '',
    'বসবাস': v.since ? `${n(v.since)} সাল হইতে` : '',
    'মৃত্যুর তারিখ': n(formatDate(v.type === 'mrito' ? v.diedOn : v.deathDate)), 'আবেদনকারী': v.applicant,
    'ওয়ারিশ সংখ্যা': count ? n(String(count)) : '',
    'অপর নাম': v.otherName, 'প্রথম কাগজ': v.doc1, 'দ্বিতীয় কাগজ': v.doc2,
    'পেশা': v.job, 'আয়': v.income ? n(v.income) : '', 'আয় কথায়': v.incomeWords,
  };
  const nfc = x => x.normalize('NFC');
  const optional = ['বাসিন্দা', 'পরিবার', 'চরিত্র', 'বসবাস'].map(nfc);
  const clean = Object.fromEntries(Object.entries(map).map(([k, x]) => [nfc(k), x]));
  const out = [];
  let template = typeText('template').normalize('NFC');
  if (!v.dob) template = template.replace(new RegExp('জন্মতারিখঃ\\s*\\{জন্মতারিখ\\},?\\s*'.normalize('NFC'), 'g'), '');
  if (!v.idNo) template = template.replace(new RegExp('\\{পরিচয়\\},?\\s*'.normalize('NFC'), 'g'), '');
  for (const par of template.split(/\n\s*\n/)) {
    const whole = nfc(par.trim());
    if (whole === nfc('{ওয়ারিশ তালিকা}')) { out.push(heirTable(v)); continue; }
    if (whole === nfc('{বক্তব্য}')) {
      (v.otherText || '__________').split(/\n+/).forEach(line => out.push(paragraph(line.trim())));
      continue;
    }
    // ব্যবহারকারীর লেখা শুধু textContent হিসেবে বসে, HTML হিসেবে নয়
    let text = '';
    for (const part of par.trim().split(/(\{[^{}]+\})/)) {
      const m = part.match(/^\{(.+)\}$/);
      const key = m && nfc(m[1]);
      if (m && key in clean) text += clean[key] || (optional.includes(key) ? '' : '__________');
      else text += part;
    }
    out.push(paragraph(text.replace(/[ \t]+/g, ' ').trim()));
  }
  return out.filter(el => el.textContent);
}

/* ---- ওয়ারিশের ঘর ---- */
const RELATIONS = ['স্ত্রী', 'স্বামী', 'পুত্র', 'কন্যা', 'পিতা', 'মাতা', 'ভাই', 'বোন', 'অন্যান্য'];
function syncHeirs() {
  form.elements.heirs.value = JSON.stringify([...$('heirRows').children].map(row => Object.fromEntries(
    [...row.querySelectorAll('[data-heir]')].map(el => [el.dataset.heir, el.value.trim()]))));
}
function heirRow(heir = {}) {
  const row = document.createElement('div');
  row.className = 'heir';
  const field = (key, label, el) => {
    el.dataset.heir = key;
    el.setAttribute('aria-label', label);
    el.value = heir[key] || (el.tagName === 'SELECT' ? RELATIONS[2] : '');
    return el;
  };
  const name = document.createElement('input');
  name.placeholder = 'ওয়ারিশের নাম';
  const relation = document.createElement('select');
  RELATIONS.forEach(r => relation.add(new Option(r)));
  const age = document.createElement('input');
  age.placeholder = 'বয়স';
  age.inputMode = 'numeric';
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'btn danger';
  del.textContent = '✕';
  del.setAttribute('aria-label', 'এই ওয়ারিশ বাদ দিন');
  del.onclick = () => { row.remove(); syncHeirs(); render(); saveForm(); };
  row.append(field('name', 'ওয়ারিশের নাম', name), field('relation', 'সম্পর্ক', relation), field('age', 'বয়স', age), del);
  return row;
}
function buildHeirs() {
  const list = parse(form.elements.heirs.value);
  const rows = Array.isArray(list) && list.length ? list : [{}];
  $('heirRows').replaceChildren(...rows.map(heirRow));
}

/* ---- সেবা পরিবর্তন ---- */
function applyType() {
  const id = currentType(), t = typeOf(id);
  form.querySelectorAll('[data-types]').forEach(f => { f.hidden = !f.dataset.types.split(' ').includes(id); });
  $('typeName').textContent = t.label;
  $('typeHead').style.borderColor = t.color;
  $('nameLabel').textContent = ['warish', 'mrito'].includes(id) ? 'মৃত ব্যক্তির পূর্ণ নাম' : 'ব্যক্তির পূর্ণ নাম';
  for (const name of ['mother']) {
    const el = form.elements[name];
    el.required = id !== 'warish';
    el.parentElement.querySelector('.req').hidden = id === 'warish';
  }
}
function setType(id) {
  if (id === currentType()) return applyType();
  if (editingRef !== null) resetForm(id);
  form.elements.type.value = id;
  for (const el of form.querySelectorAll('[name^=ok]')) el.checked = false;
  form.querySelectorAll('.field-error').forEach(e => e.remove());
  form.querySelectorAll('[aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
  $('error').hidden = true;
  applyType();
  fillSettings();
  render();
  saveForm();
}

/* ---- হোম পাতা ---- */
function icon(t) {
  const span = document.createElement('span');
  span.className = 'icon';
  span.style.background = t.color;
  span.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[t.icon]}"/></svg>`;
  return span;
}
function buildServices() {
  $('cards').replaceChildren(...CERT_TYPES.map(t => {
    const a = document.createElement('a');
    a.className = 'service';
    a.href = '#s/' + t.id;
    a.style.borderBottomColor = t.color;
    a.dataset.search = `${t.label} ${t.desc}`.normalize('NFC');
    const title = document.createElement('b');
    title.textContent = t.label;
    const desc = document.createElement('small');
    desc.textContent = t.desc;
    a.append(icon(t), title, desc);
    return a;
  }));
  const apply = document.createElement('a');
  apply.className = 'service';
  apply.href = '#apply';
  apply.style.borderBottomColor = '#0b7a4b';
  apply.dataset.search = 'আবেদনপত্র'.normalize('NFC');
  const applyTitle = document.createElement('b');
  applyTitle.textContent = 'আবেদনপত্র';
  apply.append(icon({ color: '#0b7a4b', icon: 'doc' }), applyTitle);
  $('cards').lastElementChild.before(apply);
  $('menuServices').replaceChildren(...CERT_TYPES.map(t => {
    const a = document.createElement('a');
    a.href = '#s/' + t.id;
    a.dataset.view = 's/' + t.id;
    a.textContent = t.label;
    return a;
  }));
  const link = document.createElement('a');
  link.href = '#apply'; link.dataset.view = 'apply'; link.textContent = 'আবেদনপত্র';
  $('menuServices').lastElementChild.before(link);
  const menuIcons = { home: 'home', files: 'files', edit: 'edit', daily: 'cal', apply: 'apply' };
  document.querySelectorAll('#drawer a').forEach(a => {
    const id = a.dataset.view;
    const name = menuIcons[id] || typeOf(id.slice(2)).icon;
    a.insertAdjacentHTML('afterbegin', `<svg class="mi" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`);
  });
}
function fillHome() {
  for (const k of ['orgName', 'orgSub', 'orgAddress', 'committee']) $('h-' + k).textContent = settings[k];
  $('appName').textContent = $('f-orgName').textContent = settings.orgName;
  $('f-orgAddress').textContent = settings.orgAddress;
  const phone = settings.orgAddress.match(/(\+?\d[\d-]{9,}\d)/);
  $('callBtn').hidden = !phone;
  if (phone) $('callBtn').href = 'tel:' + phone[1].replace(/-/g, '');
}

/* ---- সংরক্ষিত ফাইল (শুধু এই ডিভাইসে) ---- */
let editingRef = null;
const refKey = s => String(s).trim().replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).toLowerCase();
function allRecords() {
  const list = parse(store.get(KEY_RECORDS));
  return Array.isArray(list) ? list : [];
}
const records = () => allRecords().filter(r => !r.deleted);
function merge(a, b) {
  const map = new Map();
  for (const r of [...a, ...b]) {
    const old = map.get(r.draftId);
    if (!old || r.savedAt > old.savedAt) map.set(r.draftId, r);
  }
  return [...map.values()].sort((x, y) => y.savedAt.localeCompare(x.savedAt));
}
const putRecords = changes => store.set(KEY_RECORDS, JSON.stringify(merge(allRecords(), changes)));
const gone = r => ({ ...r, deleted: true, savedAt: new Date().toISOString() });
const findRecord = ref => records().find(r => refKey(r.data.ref) === refKey(ref));

function saveRecord() {
  const data = values();
  const same = findRecord(data.ref);
  const isOwn = same && editingRef !== null && refKey(editingRef) === refKey(data.ref);
  if (same && !isOwn && !confirm(`রেফারেন্স "${data.ref}" নামে আগে একটি ফাইল আছে (${same.data.name})। সেটি বদলে ফেলবেন?`)) return false;
  const old = editingRef === null ? same : findRecord(editingRef);
  const now = new Date().toISOString();
  const changes = [{ data, draftId, createdAt: old?.createdAt || now, savedAt: now }];
  if (same && same.draftId !== draftId) changes.push(gone(same));
  if (!putRecords(changes)) {
    toast('ফাইল সংরক্ষণ করা যায়নি। ডিভাইসের জায়গা পরীক্ষা করুন।', true);
    return true;
  }
  sync();
  setEditing(data.ref);
  saveForm();
  updateStats();
  return true;
}

function setEditing(ref) {
  editingRef = ref;
  $('editBanner').hidden = ref === null;
  $('editBanner').querySelector('span').textContent = ref === null ? '' : `সংরক্ষিত ফাইল খোলা আছে: ${ref}। পরিবর্তন করে "তথ্য সংরক্ষণ করুন" বা Download চাপুন।`;
}

/* আগের রেফারেন্স নম্বরের তালিকা, সর্বশেষটি সবার উপরে */
function fillRefs() {
  const list = records().filter(r => r.data.type !== 'apply');
  $('refList').replaceChildren(...list.map(r => new Option(r.data.name, r.data.ref)));
  $('lastRef').textContent = list.length ? `সর্বশেষ রেফারেন্স: ${list[0].data.ref} (${list[0].data.name})` : '';
}

function updateStats() {
  const list = records();
  fillRefs();
  $('statTotal').textContent = list.length ? `(মোট ${list.length})` : '';
  const items = list.slice(0, 3).map(recordItem);
  if (!items.length) items.push(emptyItem('এখনো কোনো ফাইল সংরক্ষণ করা হয়নি।'));
  $('recentList').replaceChildren(...items);
}

function setValue(el, value) {
  if (['thana', 'village'].includes(el.name) && value && ![...el.options].some(o => o.value === value)) el.add(new Option(value));
  el.value = value;
}
function openRecord(record) {
  const id = record.data.type || 'prottoyon';
  if (id === 'apply') {
    $('applyText').value = record.data.applyText;
    $('applyName').value = record.data.name;
    draftId = record.draftId;
    location.hash = 'apply';
    return;
  }
  resetForm(id);
  for (const el of form.elements) {
    if (!el.name || !(el.name in record.data)) continue;
    if (el.type === 'checkbox') el.checked = record.data[el.name];
    else setValue(el, record.data[el.name]);
  }
  form.elements.type.value = id;
  buildHeirs();
  draftId = record.draftId;
  setEditing(record.data.ref);
  applyType();
  fillSettings();
  render();
  saveForm();
  location.hash = 's/' + id;
  showView();
  scrollTo(0, 0);
}

function emptyItem(text) {
  const li = document.createElement('li');
  li.textContent = text;
  return li;
}
function recordItem(r) {
  const li = document.createElement('li');
  const title = document.createElement('b');
  title.textContent = `Ref: ${r.data.ref}`;
  const name = document.createElement('div');
  name.textContent = r.data.name;
  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.textContent = `${r.data.type === 'apply' ? 'আবেদনপত্র' : typeOf(r.data.type).label} · ${formatDate(r.data.date)}`;
  const row = document.createElement('div');
  row.className = 'row';
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'btn primary';
  open.textContent = 'খুলুন / সংশোধন';
  open.onclick = () => openRecord(r);
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'btn danger';
  del.textContent = 'মুছুন';
  del.onclick = () => {
    if (!confirm(`"${r.data.ref}" ফাইলটি মুছে ফেলবেন?`)) return;
    putRecords([gone(r)]);
    sync();
    if (editingRef !== null && refKey(editingRef) === refKey(r.data.ref)) setEditing(null);
    listFiles();
    updateStats();
    toast('ফাইলটি মুছে ফেলা হয়েছে।');
  };
  row.append(open, del);
  li.append(title, name, meta, row);
  return li;
}
function listFiles() {
  const q = refKey($('fileSearch').value);
  const items = records().filter(r => refKey(r.data.ref).includes(q) || refKey(r.data.name).includes(q)).map(recordItem);
  if (!items.length) items.push(emptyItem(q ? 'কিছু পাওয়া যায়নি।' : 'এখনো কোনো ফাইল সংরক্ষণ করা হয়নি।'));
  $('fileList').replaceChildren(...items);
}

/* ---- মেনু ও পাতা ---- */
function toggleMenu(open) {
  $('drawer').hidden = !open;
  $('shade').hidden = !open;
  $('menuBtn').setAttribute('aria-expanded', open);
  (open ? $('menuClose') : $('menuBtn')).focus();
}
let lastHash = null;
function showView() {
  const hash = location.hash.slice(1);
  const service = CERT_TYPES.find(t => hash === 's/' + t.id);
  const view = service ? 'form' : hash === 'apply' ? 'form' : ['files', 'edit', 'daily'].includes(hash) ? hash : 'home';
  $('viewHome').hidden = view !== 'home';
  $('viewForm').hidden = view !== 'form';
  $('viewFiles').hidden = view !== 'files';
  $('viewEdit').hidden = view !== 'edit';
  $('viewDaily').hidden = view !== 'daily';
  if (view === 'daily') listDay();
  document.querySelector('.actions').hidden = view !== 'form';
  document.body.classList.toggle('noactions', view !== 'form');
  document.body.classList.toggle('apply', isApply());
  const key = service || isApply() ? hash : view;
  document.querySelectorAll('#drawer a').forEach(a => {
    if (a.dataset.view === key) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (view === 'home') { fillHome(); updateStats(); }
  if (view === 'files') listFiles();
  if (view === 'edit') {
    $('findMsg').hidden = true;
    fillRefs();
  }
  if (service) setType(service.id);
  if (view === 'form') { render(); applyZoom(); }
  if (hash !== lastHash) scrollTo(0, 0);
  lastHash = hash;
}

// গোল কোণার সংযুক্ত নকশা; তিন কোণার বড় ঘর চারকোনাই থাকে, যাতে সহজে স্ক্যান হয়
function qrShape(qr) {
  const n = qr.getModuleCount(), squares = [], lines = [];
  const corner = (r, c) => (r < 7 && (c < 7 || c >= n - 7)) || (r >= n - 7 && c < 7);
  const dot = (r, c) => r < n && c < n && qr.isDark(r, c) && !corner(r, c);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (qr.isDark(r, c) && corner(r, c)) squares.push([c, r]);
    if (!dot(r, c)) continue;
    const x = c + 0.5, y = r + 0.5;
    lines.push([x, y, x, y]);
    if (dot(r, c + 1)) lines.push([x, y, x + 1, y]);
    if (dot(r + 1, c)) lines.push([x, y, x, y + 1]);
  }
  return { n, squares, lines };
}

function makeQR(v) {
  if (!settings.qr || isApply()) return null;
  const ref = v.ref || 'NOREF';
  let data = [settings.watermark ? 'UNVERIFIED-DRAFT' : '', `Ref: ${ref}`, `Name: ${v.name}`,
    v.father && `Father: ${v.father}`, v.mother && `Mother: ${v.mother}`,
    'This Certificate is Valid.'].filter(Boolean).join('\n');
  // কালো যাচাই-পাতা (verify.html): বাংলা অক্ষর ১ বাইটে রাখা হয়, তাতে QR হালকা থাকে
  const flags = (v.okResident !== false ? 1 : 0) + (v.okFamily !== false ? 2 : 0) + (v.okCharacter !== false ? 4 : 0)
    + (v.deathDate ? 8 : 0) + (settings.watermark ? 16 : 0);
  const packed = [ref, v.name, v.father, v.mother, v.house, v.block, v.village, v.post, v.thana, v.district, flags, v.idType, v.idNo]
    .map(x => String(x || '').replace(/\n/g, ' ')).join('\n').normalize('NFC');
  const bytes = Array.from(packed, ch => {
    const c = ch.charCodeAt(0);
    if (c < 128) return c;
    if (c >= 0x980 && c <= 0x9ff) return c - 0x900;
    return { '\u0964': 124, '\u200c': 1, '\u200d': 2 }[ch] || 63;
  });
  data = new URL('verify.html', location.href).href.split('#')[0] + '#2.'
    + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const qr = qrcode(0, 'M');
  qr.addData(data);
  qr.make();
  return qr;
}

function render() {
  const v = values();
  for (const k of ['orgName', 'orgSub', 'orgAddress', 'committee', 'committeeAddress', 'applies']) {
    $('v-' + k).textContent = settings[k];
  }
  $('v-title').textContent = typeText('title');
  $('v-subtitle').textContent = v.type === 'other' && v.otherTitle ? v.otherTitle : typeText('subtitle');
  $('v-ref').textContent = v.ref || '__________';
  $('v-date').textContent = formatDate(v.date) || '__________';
  $('v-body').replaceChildren(...(isApply() ? $('applyText').value.split('\n').map(paragraph) : body(v)));

  page.style.setProperty('--m', settings.margin + 'px');
  page.style.setProperty('--fs', settings.fontSize + 'px');
  $('frame').hidden = !settings.border;
  $('watermark').hidden = !settings.watermark;

  const logo = store.get(KEY_IMG + 'logo') || 'assets/img/logo.png';
  if ($('logo').getAttribute('src') !== logo) $('logo').src = logo;
  const letterhead = store.get(KEY_IMG + 'letterhead');
  $('letterhead').hidden = !letterhead;
  if (letterhead && $('letterhead').getAttribute('src') !== letterhead) $('letterhead').src = letterhead;
  $('head').hidden = !!letterhead;
  $('head').style.marginBottom = settings.headerGap + 'px';
  $('headSpace').hidden = !letterhead;
  $('headSpace').style.height = Math.max(0, settings.headerSpace + settings.headerGap - settings.margin - 14) + 'px';

  // লম্বা প্রতিষ্ঠানের নাম এক লাইনে রাখতে ছোট করা
  const name = $('v-orgName');
  name.style.fontSize = '';
  if (name.clientWidth && name.scrollWidth > name.clientWidth) {
    name.style.fontSize = Math.floor(31 * name.clientWidth / name.scrollWidth) + 'px';
  }

  qrObject = makeQR(v);
  $('qrHead').hidden = !qrObject || settings.qrPos !== 'header';
  $('qrFoot').style.visibility = qrObject && settings.qrPos === 'bottom' ? 'visible' : 'hidden';
  for (const slot of [$('qrHead'), $('qrFoot')]) slot.replaceChildren();
  if (qrObject) {
    const slot = $(settings.qrPos === 'header' ? 'qrHead' : 'qrFoot');
    const holder = document.createElement('div');
    const { n, squares, lines } = qrShape(qrObject);
    holder.innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}"><path d="${squares.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')}"/>`
      + `<path fill="none" stroke="#000" stroke-linecap="round" d="${lines.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join('')}" stroke-width="1"/></svg>`;
    const caption = document.createElement('div');
    caption.textContent = 'Scan to Verify';
    slot.append(holder, caption);
  }
  // আবেদনপত্রে লম্বা লেখা নিজে থেকেই ছোট হয়ে পাতায় বসে
  if (isApply()) {
    for (let fs = settings.fontSize; fs > 10 && isOverflowing();) page.style.setProperty('--fs', (fs -= 0.5) + 'px');
  }
  checkOverflow();
}

const isOverflowing = () => $('content').scrollHeight > $('content').clientHeight + 1;
function checkOverflow() { $('overflow').hidden = !isOverflowing(); }

function autofit() {
  while (isOverflowing() && (settings.fontSize > 12 || settings.margin > 20 || settings.headerGap > 0)) {
    if (settings.headerGap > 0) settings.headerGap = Math.max(0, settings.headerGap - 5);
    else if (settings.fontSize > 13) settings.fontSize -= 0.5;
    else if (settings.margin > 20) settings.margin -= 2;
    else settings.fontSize -= 0.5;
    render();
  }
  fillSettings();
  saveSettings();
  toast(isOverflowing() ? 'এখনও ধরছে না। লেখা ছোট করুন।' : 'পাতায় মানিয়ে নেওয়া হয়েছে।', isOverflowing());
}

/* ---- Zoom ---- */
function applyZoom() {
  if (!$('stage').clientWidth) return; // পাতা লুকানো থাকলে
  const fit = Math.min(1, ($('stage').clientWidth - 16) / 794);
  const s = zoom || fit;
  page.style.transform = `scale(${s})`;
  $('sizer').style.width = 794 * s + 'px';
  $('sizer').style.height = 1123 * s + 'px';
  $('zoomText').textContent = Math.round(s * 100) + '%';
}
const stepZoom = f => {
  const current = new DOMMatrix(getComputedStyle(page).transform).a;
  zoom = Math.min(2.5, Math.max(0.25, current * f));
  applyZoom();
};

/* ---- যাচাই ---- */
function validate() {
  if (isApply()) {
    render();
    const problem = !$('applyText').value.trim() ? 'আগে আবেদনের লেখা দিন।' : isOverflowing() ? 'লেখা এক পাতায় ধরছে না। কিছু লেখা কমান।' : '';
    if (problem) toast(problem, true);
    return !problem;
  }
  let first = null;
  form.querySelectorAll('.field-error').forEach(e => e.remove());
  for (const el of form.elements) {
    if (!el.name || el.tagName === 'FIELDSET' || el.closest('fieldset[hidden]')) continue;
    let problem = '';
    if (el.type === 'checkbox') { if (el.required && !el.checked) problem = 'যাচাই করে টিক দিন।'; }
    else if (el.required && !el.value.trim()) problem = 'এই ঘরটি পূরণ করুন।';
    else if (el.name === 'dob' && el.value && el.value > new Date().toLocaleDateString('en-CA')) problem = 'জন্ম তারিখ ভবিষ্যতের হতে পারে না।';
    el.toggleAttribute('aria-invalid', !!problem);
    if (problem) {
      el.setAttribute('aria-invalid', 'true');
      const s = document.createElement('span');
      s.className = 'field-error';
      s.textContent = problem;
      if (el.type === 'checkbox') el.parentElement.after(s);
      else el.after(s);
      first = first || el;
    }
  }
  if (!first && currentType() === 'warish' && !heirList(values()).length) {
    first = $('heirRows').querySelector('input');
    first.setAttribute('aria-invalid', 'true');
  }
  $('error').hidden = !first;
  $('error').textContent = first ? 'লাল চিহ্নিত ঘরগুলো ঠিক করুন।' : '';
  if (first) {
    first.scrollIntoView({ block: 'center' });
    first.focus({ preventScroll: true });
    toast('কিছু তথ্য বাকি আছে।', true);
    return false;
  }
  render();
  if (isOverflowing()) {
    $('preview').scrollIntoView();
    toast('লেখা পাতার বাইরে যাচ্ছে। আগে মানিয়ে নিন।', true);
    return false;
  }
  return true;
}

function fileName() {
  const name = isApply() ? $('applyName').value : values().nameEn;
  const safe = name.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60);
  return `${safe || (isApply() ? 'Abedonpotro' : 'Certificate')}.pdf`;
}

async function buildBlob() {
  let qrBox = null;
  if (qrObject) {
    const svg = page.querySelector('.qrslot svg');
    const b = page.getBoundingClientRect(), r = svg.getBoundingClientRect(), k = b.width / 794;
    qrBox = { x: (r.left - b.left) / k, y: (r.top - b.top) / k, w: r.width / k };
  }
  return CertPDF.build(page, { qr: qrObject, qrBox, watermark: settings.watermark ? WATERMARK : '', title: fileName().slice(0, -4) });
}

/* আবেদনপত্রও দৈনিক তালিকায় জমা হয় */
function saveApply() {
  const now = new Date().toISOString();
  const old = records().find(r => r.draftId === draftId && r.data.type === 'apply');
  if (!old) draftId = newId();
  const name = $('applyName').value.trim() || 'আবেদনপত্র';
  putRecords([{ draftId, createdAt: old?.createdAt || now, savedAt: now,
    data: { type: 'apply', ref: 'APP-' + draftId, name, date: new Date().toLocaleDateString('en-CA'), applyText: $('applyText').value } }]);
  sync();
  return true;
}

/* ---- অনলাইন সিঙ্ক ও QR যাচাই ---- */
function passKey(ask) {
  let key = store.get('certpad.key');
  if (!key && ask) {
    key = (prompt('সিঙ্ক পাসওয়ার্ড দিন') || '').trim();
    if (key) store.set('certpad.key', key);
  }
  return key;
}
async function cloud(body) {
  let res, out;
  try { res = await fetch(CLOUD_URL, { method: 'POST', body: JSON.stringify({ key: passKey(), ...body }) }); }
  catch { throw new Error('net'); }
  try { out = await res.json(); } catch { throw new Error('script'); }
  if (!out.ok) {
    if (out.error === 'key') store.del('certpad.key');
    throw new Error(out.error);
  }
  return out;
}
async function sync() {
  if (!CLOUD_URL || !passKey(true)) return;
  try {
    const out = await cloud({ records: allRecords() });
    putRecords(out.records);
    updateStats();
    if (out.sheetError) toast('ফাইল জমা হয়েছে, কিন্তু Google Sheet হয়নি: ' + out.sheetError, true);
  } catch (e) {
    const why = {
      key: 'পাসওয়ার্ড মেলেনি। Code.gs-এর PASSWORD হুবহু লিখুন।',
      net: 'সার্ভারে পৌঁছানো যায়নি। ইন্টারনেট এবং Deploy-এর "Who has access: Anyone" দেখুন।',
      script: 'Apps Script-এ সমস্যা। অনুমতি (Allow) ও New version Deploy দেখুন।'
    };
    toast('অনলাইনে জমা হয়নি। ' + (why[e.message] || e.message), true);
  }
}

async function download() {
  const btn = $('btnDownload');
  if (btn.getAttribute('aria-busy') === 'true') return;
  if (!validate() || !(isApply() ? saveApply() : saveRecord())) return;
  btn.setAttribute('aria-busy', 'true');
  btn.textContent = 'PDF তৈরি হচ্ছে…';
  try {
    const blob = await buildBlob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName();
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast('PDF ডাউনলোড হয়েছে: ' + a.download);
  } catch (e) {
    console.error(e);
    toast('PDF তৈরি করা যায়নি। আবার চেষ্টা করুন।', true);
  } finally {
    btn.removeAttribute('aria-busy');
    btn.textContent = 'Save PDF';
  }
}

/* ---- দৈনিক তালিকা ---- */
function listDay() {
  const pick = $('dayPick');
  const day = d => new Date(d).toLocaleDateString('en-CA');
  pick.value = pick.value || day(Date.now());
  const list = records().filter(r => day(r.createdAt) === pick.value || day(r.savedAt) === pick.value);
  $('dayCount').textContent = `মোট কাজ: ${bnDigits(String(list.length))}টি`;
  $('dayList').replaceChildren(...(list.length ? list.map(recordItem) : [emptyItem('এই তারিখে কোনো কাজ নেই।')]));
}

/* ---- ফোনে ব্যাকআপ ---- */
$('btnBackup').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(allRecords())], { type: 'application/json' }));
  a.download = `NLRC-backup-${new Date().toLocaleDateString('en-CA')}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
$('restoreFile').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const list = JSON.parse(await file.text()).filter(r => r?.draftId && r.savedAt && r.data?.ref !== undefined && r.data.name !== undefined);
    if (!list.length || !putRecords(list)) throw new Error('empty');
    listFiles();
    updateStats();
    sync();
    toast('ব্যাকআপ থেকে ফাইল ফিরিয়ে আনা হয়েছে।');
  } catch { toast('ব্যাকআপ ফাইলটি পড়া যায়নি।', true); }
};

/* ---- সেটিংস ---- */
const PER_TYPE = ['title', 'subtitle', 'template'];
function fillSettings() {
  for (const el of settingsForm.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') el.checked = settings[el.name];
    else el.value = PER_TYPE.includes(el.name) ? typeText(el.name) : settings[el.name];
    if (el.type === 'range') el.parentElement.querySelector('output').textContent = el.value;
  }
}
function saveSettings() { store.set(KEY_SETTINGS, JSON.stringify(settings)); }

settingsForm.addEventListener('input', e => {
  const el = e.target;
  if (!el.name) return;
  const value = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
  const id = currentType();
  if (PER_TYPE.includes(el.name) && id !== 'prottoyon') settings.custom = { ...settings.custom, [id]: { ...settings.custom?.[id], [el.name]: value } };
  else settings[el.name] = value;
  if (el.type === 'range') el.parentElement.querySelector('output').textContent = el.value;
  saveSettings();
  render();
});
settingsForm.addEventListener('submit', e => e.preventDefault());

settingsForm.querySelectorAll('[data-upload]').forEach(input => input.addEventListener('change', async () => {
  const file = input.files[0];
  if (!file) return;
  try {
    const bmp = await createImageBitmap(file);
    const max = input.dataset.upload === 'logo' ? 600 : 1654;
    const s = Math.min(1, max / bmp.width);
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    if (!store.set(KEY_IMG + input.dataset.upload, c.toDataURL('image/jpeg', 0.92))) throw new Error('quota');
    let note = 'ছবি যুক্ত হয়েছে।';
    if (input.dataset.upload === 'letterhead' && Math.abs(c.width / c.height - 210 / 297) > 0.02) {
      // A4 নয় এমন ছবিতে নিজের border থাকতে পারে, তাই দুটো border এড়ানো
      settings.border = false;
      fillSettings();
      saveSettings();
      note = 'ছবিটি A4 মাপের নয়, তাই অ্যাপের border বন্ধ করা হলো। পূর্ণ A4 ছবি দিলে ভালো দেখাবে।';
    }
    render();
    toast(note);
  } catch {
    toast('ছবিটি যুক্ত করা যায়নি। ছোট JPG বা PNG দিন।', true);
  }
}));
$('logo').addEventListener('load', checkOverflow);

$('removeImages').onclick = () => {
  store.del(KEY_IMG + 'logo');
  store.del(KEY_IMG + 'letterhead');
  settingsForm.querySelectorAll('[type=file]').forEach(i => { i.value = ''; });
  render();
  toast('মূল লোগো ও header ফিরিয়ে আনা হয়েছে।');
};
$('defaults').onclick = () => {
  if (!confirm('সব সেটিংস ডিফল্টে ফিরবে। চালিয়ে যাবেন?')) return;
  settings = { ...DEFAULTS, addrVersion: 3 };
  store.del(KEY_SETTINGS);
  fillSettings();
  render();
};

/* ---- ফর্ম ও বোতাম ---- */
function saveForm() {
  if ($('remember').checked) store.set(KEY_FORM, JSON.stringify({ ...values(), draftId, editingRef }));
  else store.del(KEY_FORM);
}
function resetForm(type = currentType()) {
  form.reset();
  form.elements.type.value = type;
  form.elements.heirs.value = '';
  buildHeirs();
  form.querySelectorAll('.field-error').forEach(e => e.remove());
  form.querySelectorAll('[aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
  $('error').hidden = true;
  form.elements.date.value = new Date().toLocaleDateString('en-CA');
  draftId = newId();
  setEditing(null);
  store.del(KEY_FORM);
  render();
}
form.addEventListener('input', e => {
  if (e.target.id === 'remember') return saveForm();
  if (e.target.dataset.heir) syncHeirs();
  if (e.target.name === 'ref' && editingRef === null) draftId = newId();
  if (e.target.hasAttribute('aria-invalid')) {
    e.target.removeAttribute('aria-invalid');
    (e.target.type === 'checkbox' ? e.target.parentElement.parentElement : e.target.parentElement).querySelector('.field-error')?.remove();
    if (!form.querySelector('[aria-invalid]')) $('error').hidden = true;
  }
  render();
  saveForm();
});
form.addEventListener('submit', e => e.preventDefault());

$('applyText').oninput = render;
$('btnReset').onclick = () => { if (isApply()) { $('applyText').value = ''; render(); return; } if (confirm('ফর্মের সব তথ্য মুছে যাবে। চালিয়ে যাবেন?')) { resetForm(); toast('ফর্ম খালি করা হয়েছে।'); } };
$('clearAll').onclick = () => {
  if (!confirm('ফর্ম, সেটিংস ও আপলোড করা ছবি রিসেট হবে। সংরক্ষিত ফাইল থাকবে। চালিয়ে যাবেন?')) return;
  [KEY_SETTINGS, KEY_FORM, KEY_IMG + 'logo', KEY_IMG + 'letterhead'].forEach(store.del);
  settings = { ...DEFAULTS, addrVersion: 3 };
  fillSettings();
  settingsForm.querySelectorAll('[type=file]').forEach(i => { i.value = ''; });
  resetForm();
  updateStats();
  toast('রিসেট হয়েছে।');
};
$('btnPreview').onclick = () => {
  if (!validate()) return;
  zoom = 0;
  applyZoom();
  $('preview').scrollIntoView({ behavior: 'smooth' });
};
$('btnDownload').onclick = download;
$('btnPrint').onclick = () => { if (validate() && (isApply() ? saveApply() : saveRecord())) { window.print(); } };
$('btnSave').onclick = () => { if (validate() && saveRecord()) { toast('ফাইলটি সংরক্ষণ হয়েছে।'); } };
$('menuBtn').onclick = () => toggleMenu(true);
$('menuClose').onclick = $('shade').onclick = () => toggleMenu(false);
$('drawer').addEventListener('click', e => { if (e.target.closest('a')) toggleMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('drawer').hidden) toggleMenu(false); });
addEventListener('hashchange', showView);
$('cancelEdit').onclick = () => { resetForm(); form.elements.ref.focus(); };
$('addHeir').onclick = () => { $('heirRows').append(heirRow()); syncHeirs(); saveForm(); };
$('goServices').onclick = e => { e.preventDefault(); $('services').scrollIntoView({ behavior: 'smooth' }); };
$('serviceSearch').oninput = e => {
  const q = e.target.value.trim().normalize('NFC');
  $('cards').querySelectorAll('a').forEach(a => { a.hidden = !a.dataset.search.includes(q); });
};
$('fileSearch').oninput = listFiles;
$('dayPick').onchange = listDay;
addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
navigator.storage?.persist?.();
$('findForm').onsubmit = e => {
  e.preventDefault();
  const record = findRecord($('findRef').value);
  $('findMsg').hidden = !!record;
  $('findMsg').textContent = record ? '' : 'এই রেফারেন্সে কোনো ফাইল পাওয়া যায়নি। "সংরক্ষিত ফাইল" তালিকা দেখুন।';
  if (record) { $('findRef').value = ''; openRecord(record); }
};
let oldTitle = document.title;
addEventListener('beforeprint', () => { oldTitle = document.title; document.title = fileName().slice(0, -4); });
addEventListener('afterprint', () => { document.title = oldTitle; });
$('autofit').onclick = autofit;
$('zoomIn').onclick = () => stepZoom(1.25);
$('zoomOut').onclick = () => stepZoom(0.8);
$('zoomFit').onclick = () => { zoom = 0; applyZoom(); };
addEventListener('resize', applyZoom);

/* ---- PWA ---- */
let installEvent;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; $('install').hidden = false; });
$('install').onclick = async () => {
  if (!installEvent) return;
  await installEvent.prompt();
  installEvent = null;
  $('install').hidden = true;
};
addEventListener('appinstalled', () => { $('install').hidden = true; toast('অ্যাপ ইনস্টল হয়েছে।'); });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('service-worker.js').catch(() => toast('অফলাইন সুবিধা চালু করা যায়নি।', true));
}

/* ---- শুরু ---- */
const saved = parse(store.get(KEY_FORM));
for (const el of form.elements) {
  if (el.name && el.name in saved) {
    if (el.type === 'checkbox') el.checked = saved[el.name];
    else setValue(el, saved[el.name]);
    $('remember').checked = true;
  }
}
buildHeirs();
if (saved.draftId) draftId = saved.draftId;
if (saved.editingRef) setEditing(saved.editingRef);
if (!form.elements.date.value) form.elements.date.value = new Date().toLocaleDateString('en-CA');
buildServices();
applyType();
fillSettings();
render();
updateStats();
showView();
sync();
document.fonts.load('700 20px "SolaimanLipi"', 'ক').then(() => document.fonts.ready).then(() => { render(); applyZoom(); });

/* ---- লগইন সুরক্ষা: প্রতি ২৪ ঘণ্টায় একবার ---- */
(() => {
  const AUTH = 'certpad.auth', SESSION = 'certpad.session', DAY = 86400000;
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = 'auth.css';
  document.head.append(css);

  const digits = t => t.replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/\D/g, '');
  const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
  async function hash(text, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(text), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150000 }, key, 256));
  }
  const account = () => parse(localStorage.getItem(AUTH));
  const active = () => { const age = Date.now() - Number(localStorage.getItem(SESSION)); return age >= 0 && age < DAY; };

  function note(text, ok) {
    const n = document.createElement('div');
    n.className = 'auth-note ' + (ok ? 'ok' : 'no');
    n.setAttribute('role', 'alert');
    n.textContent = text;
    document.body.append(n);
    setTimeout(() => n.remove(), 3000);
  }

  const gate = document.createElement('div');
  gate.id = 'gate';
  const lockPage = on => [...document.body.children].forEach(el => { if (el !== gate) el.inert = on; });
  const close = () => { lockPage(false); gate.remove(); };

  const FIELDS = {
    phone: ['ফোন নাম্বার', 'tel'], old: ['বর্তমান পাসওয়ার্ড', 'password'], code: ['রিকভারি কোড', 'text'],
    pass: ['লগইন পাসওয়ার্ড', 'password'], again: ['পাসওয়ার্ড আবার লিখুন', 'password'],
  };
  const MODES = {
    login: ['লগইন করুন', ['phone', 'pass'], 'লগইন'],
    setup: ['নতুন লগইন তৈরি করুন', ['phone', 'pass', 'again'], 'তৈরি করুন'],
    change: ['পাসওয়ার্ড পরিবর্তন', ['old', 'pass', 'again'], 'পরিবর্তন করুন'],
    recode: ['নতুন রিকভারি কোড', ['old'], 'কোড নিন'],
    forgot: ['পাসওয়ার্ড ভুলে গেছেন', ['phone', 'code', 'pass', 'again'], 'নতুন পাসওয়ার্ড দিন'],
  };

  function open(mode) {
    const [title, fields, action] = MODES[mode];
    gate.innerHTML = `<form><img src="assets/img/logo.png" alt=""><h2>${title}</h2>`
      + fields.map(f => `<label>${FIELDS[f][0]}<input name="${f}" type="${FIELDS[f][1]}" required></label>`).join('')
      + `<button class="main">${action}</button>`
      + (mode === 'login' ? '<button type="button" class="link" data-go="forgot">পাসওয়ার্ড ভুলে গেছেন?</button>' : '')
      + (mode === 'change' || mode === 'forgot' || mode === 'recode' ? '<button type="button" class="link" data-go="back">ফিরে যান</button>' : '')
      + '</form>';
    document.body.append(gate);
    lockPage(true);
    const form = gate.firstChild;
    const back = gate.querySelector('[data-go="back"]');
    if (back) back.onclick = () => (active() ? close() : open('login'));
    const forgot = gate.querySelector('[data-go="forgot"]');
    if (forgot) forgot.onclick = () => open('forgot');
    form.onsubmit = async e => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(form));
      const a = account();
      if ('again' in v && (v.pass.length < 6 || v.pass !== v.again)) return note('পাসওয়ার্ড অন্তত ৬ অক্ষরের ও দুই ঘরে একই হতে হবে', false);
      const phone = digits(v.phone || '');
      if (mode === 'setup' && phone.length < 11) return note('সঠিক ফোন নাম্বার দিন', false);
      if (mode === 'login' && (phone !== a.phone || await hash(v.pass, a.salt) !== a.pass)) return note('লগ-ইন ব্যর্থ হয়েছে', false);
      if (mode === 'change' && await hash(v.old, a.salt) !== a.pass) return note('বর্তমান পাসওয়ার্ড ভুল', false);
      if (mode === 'forgot' && (phone !== a.phone || await hash(v.code.trim().toLowerCase(), a.salt) !== a.code)) return note('ফোন নাম্বার বা রিকভারি কোড ভুল', false);
      if (mode === 'recode') {
        if (await hash(v.old, a.salt) !== a.pass) return note('বর্তমান পাসওয়ার্ড ভুল', false);
        const fresh = random(5);
        localStorage.setItem(AUTH, JSON.stringify({ ...a, code: await hash(fresh, a.salt) }));
        alert(`আপনার নতুন রিকভারি কোড: ${fresh}\n\nএখনই কাগজে লিখে রাখুন। আগের কোডটি আর চলবে না।`);
        return close();
      }
      if (mode !== 'login') {
        const salt = mode === 'setup' ? random(16) : a.salt;
        const code = mode === 'setup' ? random(5) : null;
        localStorage.setItem(AUTH, JSON.stringify({ phone: mode === 'change' ? a.phone : phone, salt, pass: await hash(v.pass, salt), code: code ? await hash(code, salt) : a.code }));
        if (code) alert(`আপনার রিকভারি কোড: ${code}\n\nএখনই কাগজে লিখে রাখুন। পাসওয়ার্ড ভুলে গেলে এটি লাগবে, আর দেখানো হবে না।`);
      }
      localStorage.setItem(SESSION, String(Date.now()));
      close();
      note(mode === 'change' ? 'পাসওয়ার্ড পরিবর্তন হয়েছে' : 'লগ-ইন সফল হয়েছে', true);
    };
  }

  const menu = $('menuServices').parentElement;
  [['পাসওয়ার্ড পরিবর্তন', () => open('change')], ['নতুন রিকভারি কোড', () => open('recode')], ['লগ-আউট', () => { localStorage.removeItem(SESSION); open('login'); }]].forEach(([text, run]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'auth-menu'; b.textContent = text; b.onclick = run;
    menu.append(b);
  });

  const check = () => { if (!gate.isConnected && !active()) open(account().pass ? 'login' : 'setup'); };
  check();
  setInterval(check, 60000);
  document.addEventListener('visibilitychange', check);
})();

/* ---- হোম ব্যানার: নতুন ছবি উপরে, লেখা নিচে; জায়গা "সাম্প্রতিক ফাইল"-এর আগে ---- */
(() => {
  const banner = document.querySelector('.banner');
  if (!banner) return;
  const img = document.createElement('img');
  img.src = 'hero.jpg';
  img.alt = 'অনলাইনে নাগরিক সেবা';
  Object.assign(img.style, { display: 'block', width: '100%', height: 'auto' });
  banner.prepend(img);
  Object.assign(banner.style, { background: '#fff', paddingTop: '0', margin: '18px 0' });
  $('statTotal').closest('h3').before(banner);
})();

/* ---- ডাকঘর, তারিখ (দিন/মাস/বছর), ভাষা ও ডার্ক মোড ---- */
(() => {
  /* ১) ডাকঘর তালিকা */
  const old = document.querySelector('input[name="post"]');
  if (old) {
    const s = document.createElement('select');
    s.name = 'post';
    const saved = old.value;
    [['নির্বাচন করুন', ''], ...['মোহাম্মদপুর-১২০৭', 'মিরপুর-১২১৬', 'পল্লবী-১২১৬'].map(x => [x, x])]
      .forEach(([t, v]) => s.add(new Option(t, v)));
    if (saved && ![...s.options].some(o => o.value === saved)) s.add(new Option(saved, saved));
    s.value = saved;
    // পুরনো ফাইল খুললে আগের ডাকঘর যেন হারিয়ে না যায়
    const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    Object.defineProperty(s, 'value', {
      get: () => proto.get.call(s),
      set: v => { if (v && ![...s.options].some(o => o.value === v)) s.add(new Option(v, v)); proto.set.call(s, v); },
    });
    old.replaceWith(s);
  }

  /* ৩) তারিখ: dd/mm/yyyy, হাতে লেখা ও ক্যালেন্ডার দুটোই */
  const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const refreshers = [];
  function enhance(el) {
    if (el.dataset.dmy) return;
    el.dataset.dmy = '1';
    const row = document.createElement('span'), text = document.createElement('input'), pick = document.createElement('button');
    row.className = 'dmy';
    text.inputMode = 'numeric'; text.placeholder = 'dd-mm-yyyy'; text.maxLength = 10;
    pick.type = 'button'; pick.textContent = '📅'; pick.setAttribute('aria-label', 'ক্যালেন্ডার');
    row.append(text, pick);
    el.after(row);
    el.classList.add('dmy-native');
    el.tabIndex = -1;
    let typing = false;
    const refresh = () => { if (!typing) text.value = native.get.call(el).split('-').reverse().join('-'); };
    Object.defineProperty(el, 'value', { get: () => native.get.call(el), set: v => { native.set.call(el, v); refresh(); } });
    text.addEventListener('input', e => {
      e.stopPropagation();
      const raw = text.value.replace(/[০-৯]/g, c => '০১২৩৪৫৬৭৮৯'.indexOf(c));
      const d = raw.replace(/\D/g, '').slice(0, 8);
      const separators = (raw.match(/[-/]/g) || []).length;
      text.value = d.slice(0, 2)
        + (d.length > 2 || separators > 0 ? '-' + d.slice(2, 4) : '')
        + (d.length > 4 || separators > 1 ? '-' + d.slice(4) : '');
      const iso = `${d.slice(4)}-${d.slice(2, 4)}-${d.slice(0, 2)}`;
      const date = new Date(iso);
      const valid = d.length === 8 && !isNaN(date) && date.toISOString().startsWith(iso);
      typing = true;
      native.set.call(el, valid ? iso : '');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      typing = false;
    });
    el.addEventListener('change', refresh);
    pick.onclick = () => { try { el.showPicker(); } catch { el.focus(); el.click(); } };
    refreshers.push(refresh);
    refresh();
  }
  const dates = () => document.querySelectorAll('input[type="date"]').forEach(enhance);
  document.addEventListener('reset', () => setTimeout(() => refreshers.forEach(f => f())));

  /* ২) বাংলা / English (সনদের লেখা বাংলাই থাকে) */
  const EN = Object.fromEntries(`অ্যাপ ইনস্টল=Install App|মেনু=Menu|হোম=Home|‹ হোম=‹ Home|আগের ফাইল=Previous Files|সংশোধন=Correction|দৈনিক তালিকা=Daily List|সেবাসমূহ=Services|সনদ ও প্রত্যয়ন সেবা সমূহ=Certificate Services|সনদ ও প্রত্যয়ন সেবাসমূহ=Certificate Services|আমাদের সেবাসমূহ:=Our services:|ফোন করুন=Call|সাম্প্রতিক ফাইল=Recent Files|কীভাবে ব্যবহার করবেন=How to use|সেবা নির্বাচন করুন=Choose a service|তথ্য পূরণ করে যাচাই করুন=Fill in and verify|PDF ডাউনলোড বা প্রিন্ট করুন=Download or print the PDF|সেবা খুঁজুন (যেমন: ওয়ারিশ)=Search services|খুঁজুন (রেফারেন্স বা নাম)=Search (reference or name)|তারিখ=Date|রেফারেন্স নম্বর=Reference number|ফাইল খুলুন=Open file|আগের ফাইলের রেফারেন্স নম্বর লিখে খুঁজুন।=Find a file by its reference number.|এই তালিকা এই ফোনে সংরক্ষিত থাকে।=This list is saved on this phone.|প্রত্যয়ন পত্র=Testimonial|চারিত্রিক ও সাধারণ প্রত্যয়ন=Character and general|নাগরিক সনদ=Citizenship Certificate|নাগরিকত্বের সনদ=Proof of citizenship|ওয়ারিশ সনদ=Succession Certificate|মৃত ব্যক্তির ওয়ারিশ তালিকা=List of heirs|স্থায়ী বাসিন্দা সনদ=Permanent Resident|এলাকায় স্থায়ী বসবাসের সনদ=Proof of residence|একই ব্যক্তির সনদ=Same Person Certificate|দুই কাগজে দুই নাম হলে=For two names on documents|নতুন ভোটার প্রত্যয়ন=New Voter Testimonial|ভোটার তালিকায় নাম তোলার জন্য=For voter registration|মাসিক আয় প্রত্যয়ন=Monthly Income|পেশা ও মাসিক আয়=Occupation and income|মৃত ব্যক্তির প্রত্যয়ন=Deceased Person|মৃত্যু সংক্রান্ত প্রত্যয়ন=Death-related|আবেদনপত্র=Application|অন্যান্য=Others|ব্যক্তির তথ্য=Personal details|চিহ্নিত ঘর অবশ্যই পূরণ করতে হবে।=Marked fields are required.|প্যাডের তারিখ=Pad date|ব্যক্তির পূর্ণ নাম=Full name|ইংরেজি নাম (PDF ফাইলের নাম)=English name (PDF file name)|পরিচয়পত্রের ধরন=ID type|জাতীয় পরিচয়পত্র=National ID|জন্মনিবন্ধন=Birth registration|নম্বর (ঐচ্ছিক)=Number (optional)|জন্ম তারিখ (ঐচ্ছিক)=Date of birth (optional)|পিতার নাম=Father’s name|মাতার নাম=Mother’s name|বাসা/হোল্ডিং নম্বর=House/holding number|ব্লক/রাস্তা=Block/road|গ্রাম/মহল্লা=Village/area|ডাকঘর=Post office|থানা/উপজেলা=Thana/Upazila|জেলা=District|বসবাস=Residence|মৃত্যুর তারিখ=Date of death|আবেদনকারীর নাম=Applicant’s name|পেশা=Occupation|মাসিক আয় (টাকা)=Monthly income (Tk)|নতুন ফাইল শুরু করুন=Start a new file|তথ্য সংরক্ষণ করুন=Save details|সেটিংস=Settings|পাসওয়ার্ড পরিবর্তন=Change password|নতুন রিকভারি কোড=New recovery code|লগ-আউট=Log out|ডার্ক মোড=Dark mode|লাইট মোড=Light mode`
    .normalize('NFC').split('|').map(p => p.split('=')));
  let en = localStorage.getItem('certpad.lang') === 'en';
  const lang = document.createElement('button');
  lang.type = 'button'; lang.className = 'lang-btn';
  const convert = bn => { const k = bn.trim().normalize('NFC'); return en && Object.hasOwn(EN, k) ? EN[k] : bn; };
  function translate() {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement;
      // value ছাড়া option-এর লেখাই সনদে যায়, তাই বদলানো হয় না
      if (p === lang || p.closest('#page,script,svg') || (p.tagName === 'OPTION' && !p.hasAttribute('value'))) continue;
      if (n.shown !== n.data) n.bn = n.data;
      const want = convert(n.bn);
      if (n.data !== want) n.data = want;
      n.shown = want;
    }
    document.querySelectorAll('[placeholder]').forEach(el => {
      el.dataset.ph ||= el.placeholder;
      el.placeholder = convert(el.dataset.ph);
    });
    const label = en ? 'English' : 'বাংলা';
    if (lang.textContent !== label) lang.textContent = label;
  }
  lang.onclick = () => { en = !en; localStorage.setItem('certpad.lang', en ? 'en' : 'bn'); translate(); };
  const call = [...document.querySelectorAll('a,button')].find(e => e.textContent.includes('ফোন করুন'));
  if (call) call.after(lang); else document.querySelector('.bar')?.append(lang);
  // তিনটি হোম বাটন একই সারি ও সমান প্রস্থ; পরিচিতি তাদের নিচে।
  const choose = $('goServices');
  if (call && choose && call.parentElement === choose.parentElement && lang.parentElement === choose.parentElement) {
    const actions = choose.parentElement;
    actions.classList.add('home-actions-equal');
    choose.classList.add('home-action-service');
    call.classList.add('home-action-call');
    lang.classList.add('home-action-language');
    const banner = document.querySelector('.banner');
    if (banner) actions.after(banner);
  }
  const homeStyle = document.createElement('style');
  homeStyle.textContent = `
    .home-actions-equal { display:grid !important; grid-template-columns:repeat(3,minmax(0,1fr)) !important; gap:clamp(6px,2vw,14px) !important; align-items:stretch !important; }
    .home-actions-equal > .home-action-service,
    .home-actions-equal > .home-action-call,
    .home-actions-equal > .home-action-language { box-sizing:border-box !important; width:100% !important; min-width:0 !important; min-height:76px !important; height:100% !important; margin:0 !important; padding:10px 5px !important; display:flex !important; align-items:center !important; justify-content:center !important; text-align:center !important; font-size:clamp(14px,3.6vw,19px) !important; line-height:1.35 !important; border:2px solid !important; border-radius:14px !important; white-space:normal !important; overflow-wrap:anywhere; }
    .home-actions-equal > .home-action-service { background:#b8f2d7 !important; color:#07583d !important; border-color:#53d3a2 !important; }
    .home-actions-equal > .home-action-call { background:#f7d88a !important; color:#674508 !important; border-color:#e5b65d !important; }
    .home-actions-equal > .home-action-language { background:#c9e6ff !important; color:#124b78 !important; border-color:#78b7ef !important; }
    .dmy input { font-size:16px; }
  `;
  document.head.append(homeStyle);

  /* ৪) ডার্ক / লাইট মোড, "অন্যান্য"-এর নিচে */
  const mode = document.createElement('button');
  mode.type = 'button'; mode.className = 'auth-menu';
  const paint = dark => {
    document.documentElement.classList.toggle('dark', dark);
    mode.textContent = dark ? 'লাইট মোড' : 'ডার্ক মোড';
  };
  mode.onclick = () => {
    const dark = !document.documentElement.classList.contains('dark');
    localStorage.setItem('certpad.dark', dark ? '1' : '');
    paint(dark);
  };
  $('menuServices').after(mode);
  paint(localStorage.getItem('certpad.dark') === '1');

  dates();
  translate();
  new MutationObserver(() => { dates(); translate(); })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
})();
