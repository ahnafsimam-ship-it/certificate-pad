/* ফাইল বদলালে VERSION বাড়ান, তাহলে ফোনে নতুন কপি আসবে */
const VERSION = 'certpad-v16';
const ASSETS = [
  './', 'index.html', 'style.css', 'app.js', 'auth.css', 'config.js', 'verify.html', 'verify.js', 'assets/img/hero.svg', 'assets/fonts/LiberationSerif-Regular.ttf', 'types.js', 'pdf.js', 'manifest.json',
  'lib/hb.js', 'lib/hbjs.js', 'lib/hb.wasm', 'lib/qrcode.js',
  'assets/fonts/SolaimanLipi-Regular.ttf', 'assets/fonts/SolaimanLipi-Bold.ttf',
  'assets/fonts/Tinos-Bold.ttf',
  'assets/img/logo.png', 'assets/img/calligraphy.png', 'assets/img/letterhead-a4.jpg',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => Promise.allSettled(ASSETS.map(u => c.add(new Request(u, { cache: 'reload' }))))) // একটি ফাইল না থাকলেও আপডেট আটকাবে না
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('certpad-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // ইন্টারনেট থাকলে সবসময় নতুন ফাইল, না থাকলে জমা কপি
  e.respondWith(caches.open(VERSION).then(async cache => {
    try {
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) await cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  }));
});
