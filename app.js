'use strict';
const $ = id => document.getElementById(id);
const form = $('form'), settingsForm = $('settings'), page = $('page');
const KEY_SETTINGS = 'certpad.settings', KEY_FORM = 'certpad.form', KEY_IMG = 'certpad.img.';
const WATERMARK = 'খসড়া / অনুমোদনের জন্য';

const DEFAULTS = {
  orgName: 'NON LOCAL RELIEF COMMITTEE',
  orgSub: 'UNDER THE SECRETARY, MINISTRY OF LOCAL. GOVERNMENT, DHAKA BANGLADESH',
  orgAddress: 'Zone #A, Ganeve,Camp Mohammadpur, Dhaka - 1207, Mobile: 01996-851965',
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
  border: true, qr: true, watermark: false, qrPos: 'bottom', verifyUrl: '',
};

/* ---- নিরাপদ local storage ---- */
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* storage বন্ধ */ } },
};
const parse = s => { try { return JSON.parse(s) || {}; } catch { return {}; } };

let settings = { ...DEFAULTS, ...parse(store.get(KEY_SETTINGS)) };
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
function formatDate(iso, digits) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  const out = `${d}/${m}/${y}`;
  return digits === 'bn' ? bnDigits(out) : out;
}

/* ---- Preview ---- */
function body(v) {
  const address = [
    ['বাসা/হোল্ডিংঃ ', v.house], ['ব্লক/রাস্তাঃ ', v.block], ['গ্রাম/মহল্লাঃ ', v.village],
    ['ডাকঘরঃ ', v.post], ['থানা/উপজেলাঃ ', v.thana], ['জেলাঃ ', v.district],
  ].filter(([, x]) => x).map(([l, x]) => l + x).join(', ');
  const idLabel = v.idType === 'brn' ? 'জন্মনিবন্ধন নং' : 'জাতীয় পরিচয়পত্র নং';
  const map = {
    'নাম': v.name, 'জন্মতারিখ': formatDate(v.dob, v.digits),
    'পরিচয়': `${idLabel}ঃ ${v.idNo || '__________'}`,
    'পিতার নাম': v.father, 'মাতার নাম': v.mother, 'ঠিকানা': address,
    'বাসিন্দা': v.okResident ? settings.resident : '',
    'পরিবার': v.okFamily ? settings.family : '',
    'চরিত্র': v.okCharacter ? settings.character : '',
  };
  const optional = ['বাসিন্দা', 'পরিবার', 'চরিত্র'];
  const clean = Object.fromEntries(Object.entries(map).map(([k, x]) => [k.normalize('NFC'), x]));
  return settings.template.split(/\n\s*\n/).map(par => {
    const p = document.createElement('p');
    // ব্যবহারকারীর লেখা শুধু textContent হিসেবে বসে, HTML হিসেবে নয়
    let text = '';
    for (const part of par.trim().split(/(\{[^{}]+\})/)) {
      const m = part.match(/^\{(.+)\}$/);
      const key = m && m[1].normalize('NFC');
      if (m && key in clean) {
        text += clean[key] || (optional.map(o => o.normalize('NFC')).includes(key) ? '' : '__________');
      } else text += part;
    }
    p.textContent = text.replace(/[ \t]+/g, ' ').trim();
    return p;
  }).filter(p => p.textContent);
}

function makeQR(v) {
  if (!settings.qr) return null;
  const ref = v.ref || 'NOREF';
  let data = `${settings.watermark ? 'UNVERIFIED-DRAFT | ' : ''}Ref: ${ref} | ID: ${draftId}`;
  if (/^https:\/\//i.test(settings.verifyUrl)) {
    try {
      const url = new URL(settings.verifyUrl);
      url.searchParams.set('ref', ref);
      url.searchParams.set('id', draftId);
      data = url.href;
    } catch { /* ভুল URL হলে reference-ই থাকবে */ }
  }
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const qr = qrcode(0, 'M');
  qr.addData(data);
  qr.make();
  return qr;
}

function render() {
  const v = values();
  for (const k of ['orgName', 'orgSub', 'orgAddress', 'title', 'committee', 'committeeAddress', 'applies', 'subtitle']) {
    $('v-' + k).textContent = settings[k];
  }
  $('v-ref').textContent = v.ref || '__________';
  $('v-date').textContent = formatDate(v.date, v.digits) || '__________';
  $('v-body').replaceChildren(...body(v));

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
    holder.innerHTML = qrObject.createSvgTag({ cellSize: 2, margin: 4, scalable: true });
    const caption = document.createElement('div');
    caption.textContent = `রেফারেন্স: ${v.ref || '__________'}`;
    slot.append(holder, caption);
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
  let first = null;
  form.querySelectorAll('.field-error').forEach(e => e.remove());
  for (const el of form.elements) {
    if (!el.name || el.type === 'checkbox') continue;
    let problem = '';
    if (el.required && !el.value.trim()) problem = 'এই ঘরটি পূরণ করুন।';
    else if (el.name === 'dob' && el.value && el.value > new Date().toLocaleDateString('en-CA')) problem = 'জন্ম তারিখ ভবিষ্যতের হতে পারে না।';
    el.toggleAttribute('aria-invalid', !!problem);
    if (problem) {
      el.setAttribute('aria-invalid', 'true');
      const s = document.createElement('span');
      s.className = 'field-error';
      s.textContent = problem;
      el.after(s);
      first = first || el;
    }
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
  const v = values();
  const safe = s => s.replace(/[\\/:*?"<>|()\s]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return `Draft_${safe(v.ref)}_${safe(v.name)}.pdf`;
}

async function download() {
  if (!validate()) return;
  const btn = $('btnDownload');
  if (btn.getAttribute('aria-busy') === 'true') return;
  btn.setAttribute('aria-busy', 'true');
  btn.textContent = 'PDF তৈরি হচ্ছে…';
  try {
    let qrBox = null;
    if (qrObject) {
      const svg = page.querySelector('.qrslot svg');
      const b = page.getBoundingClientRect(), r = svg.getBoundingClientRect(), k = b.width / 794;
      qrBox = { x: (r.left - b.left) / k, y: (r.top - b.top) / k, w: r.width / k };
    }
    const blob = await CertPDF.build(page, { qr: qrObject, qrBox, watermark: settings.watermark ? WATERMARK : '', title: fileName().slice(0, -4) });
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
    toast('PDF তৈরি করা যায়নি। আবার চেষ্টা করুন, অথবা Print → Save as PDF ব্যবহার করুন।', true);
  } finally {
    btn.removeAttribute('aria-busy');
    btn.textContent = 'Download Draft PDF';
  }
}

/* ---- সেটিংস ---- */
function fillSettings() {
  for (const el of settingsForm.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') el.checked = settings[el.name];
    else el.value = settings[el.name];
    if (el.type === 'range') el.parentElement.querySelector('output').textContent = el.value;
  }
}
function saveSettings() { store.set(KEY_SETTINGS, JSON.stringify(settings)); }

settingsForm.addEventListener('input', e => {
  const el = e.target;
  if (!el.name) return;
  settings[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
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
  settings = { ...DEFAULTS };
  store.del(KEY_SETTINGS);
  fillSettings();
  render();
};

/* ---- ফর্ম ও বোতাম ---- */
function saveForm() {
  if ($('remember').checked) store.set(KEY_FORM, JSON.stringify({ ...values(), draftId }));
  else store.del(KEY_FORM);
}
function resetForm() {
  form.reset();
  form.querySelectorAll('.field-error').forEach(e => e.remove());
  form.querySelectorAll('[aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
  $('error').hidden = true;
  form.elements.date.value = new Date().toLocaleDateString('en-CA');
  draftId = newId();
  store.del(KEY_FORM);
  render();
}
form.addEventListener('input', e => {
  if (e.target.id === 'remember') return saveForm();
  if (e.target.name === 'ref') draftId = newId();
  if (e.target.hasAttribute('aria-invalid')) {
    e.target.removeAttribute('aria-invalid');
    e.target.parentElement.querySelector('.field-error')?.remove();
    if (!form.querySelector('[aria-invalid]')) $('error').hidden = true;
  }
  render();
  saveForm();
});
form.addEventListener('submit', e => e.preventDefault());

$('btnReset').onclick = () => { if (confirm('ফর্মের সব তথ্য মুছে যাবে। চালিয়ে যাবেন?')) { resetForm(); toast('ফর্ম খালি করা হয়েছে।'); } };
$('clearAll').onclick = () => {
  if (!confirm('ফর্ম, সেটিংস ও আপলোড করা ছবি সব মুছে যাবে। চালিয়ে যাবেন?')) return;
  [KEY_SETTINGS, KEY_FORM, KEY_IMG + 'logo', KEY_IMG + 'letterhead'].forEach(store.del);
  settings = { ...DEFAULTS };
  fillSettings();
  settingsForm.querySelectorAll('[type=file]').forEach(i => { i.value = ''; });
  resetForm();
  toast('সব ডেটা মুছে ফেলা হয়েছে।');
};
$('btnPreview').onclick = () => {
  if (!validate()) return;
  zoom = 0;
  applyZoom();
  $('preview').scrollIntoView({ behavior: 'smooth' });
};
$('btnDownload').onclick = download;
$('btnPrint').onclick = () => { if (validate()) window.print(); };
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

let offlineReady = false;
function network() {
  $('net').textContent = !navigator.onLine ? '● অফলাইনে চলছে' : offlineReady ? '● অফলাইনে ব্যবহারের জন্য প্রস্তুত' : '● অনলাইন';
}
addEventListener('online', network);
addEventListener('offline', network);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('service-worker.js').catch(() => toast('অফলাইন সুবিধা চালু করা যায়নি।', true));
  navigator.serviceWorker.ready.then(() => { offlineReady = true; network(); });
}

/* ---- শুরু ---- */
const saved = parse(store.get(KEY_FORM));
for (const el of form.elements) {
  if (el.name && el.name in saved) {
    if (el.type === 'checkbox') el.checked = saved[el.name];
    else el.value = saved[el.name];
    $('remember').checked = true;
  }
}
if (saved.draftId) draftId = saved.draftId;
if (!form.elements.date.value) form.elements.date.value = new Date().toLocaleDateString('en-CA');
fillSettings();
network();
render();
applyZoom();
document.fonts.load('700 20px "Hind Siliguri"', 'ক').then(() => document.fonts.ready).then(() => { render(); applyZoom(); });
