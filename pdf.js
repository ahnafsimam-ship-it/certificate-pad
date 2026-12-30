/* ছোট PDF writer: HarfBuzz দিয়ে বাংলা shaping, TrueType font embed, selectable text।
   Preview-এর DOM থেকে প্রতিটি শব্দের অবস্থান মেপে হুবহু একই জায়গায় আঁকে। */
'use strict';
const CertPDF = (() => {
  const FILES = {
    R: ['assets/fonts/SolaimanLipi-Regular.ttf', 'SolaimanLipi'],
    B: ['assets/fonts/SolaimanLipi-Bold.ttf', 'SolaimanLipi-Bold'],
    T: ['assets/fonts/Tinos-Bold.ttf', 'Tinos-Bold'],
    TR: ['assets/fonts/LiberationSerif-Regular.ttf', 'LiberationSerif'],
  };
  let engine;

  async function load() {
    if (engine) return engine;
    const get = async url => {
      const r = await fetch(url);
      if (!r.ok) throw new Error('ফাইল পাওয়া যায়নি: ' + url);
      return r.arrayBuffer();
    };
    const hb = hbjs(await createHarfBuzz());
    const fonts = {};
    await Promise.all(Object.entries(FILES).map(async ([key, [url, name]]) => {
      const data = await get(url);
      const face = hb.createFace(hb.createBlob(data), 0);
      const font = hb.createFont(face);
      const table = tag => { const t = face.reference_table(tag).slice(); return new DataView(t.buffer); };
      const hhea = table('hhea'), hmtx = table('hmtx'), head = table('head');
      const count = hhea.getUint16(34);
      fonts[key] = {
        name, data, font, upem: face.upem,
        asc: hhea.getInt16(4), desc: -hhea.getInt16(6),
        bbox: [36, 38, 40, 42].map(o => head.getInt16(o)),
        width: g => hmtx.getUint16(Math.min(g, count - 1) * 4),
      };
    }));
    engine = { hb, fonts };
    return engine;
  }

  function shape(key, text) {
    const { hb, fonts } = engine;
    const buf = hb.createBuffer();
    buf.addText(text);
    buf.guessSegmentProperties();
    hb.shape(fonts[key].font, buf);
    const out = buf.json();
    buf.destroy();
    return out;
  }

  const hex4 = n => n.toString(16).padStart(4, '0');
  const utf16 = s => [...Array(s.length).keys()].map(i => hex4(s.charCodeAt(i))).join('');
  const num = n => (Math.round(n * 1000) / 1000).toString();
  const rgb = css => (css.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(v => num(v / 255)).join(' ');

  function collect(page) {
    const base = page.getBoundingClientRect();
    const k = base.width / page.offsetWidth;
    const box = r => ({ x: (r.left - base.left) / k, y: (r.top - base.top) / k, w: r.width / k, h: r.height / k });
    const visible = el => el.getClientRects().length > 0;
    const words = [], rects = [], frames = [], images = [];

    page.querySelectorAll('[data-pdf]').forEach(el => {
      if (!visible(el)) return;
      const cs = getComputedStyle(el), b = box(el.getBoundingClientRect());
      if (el.dataset.pdf === 'rect') rects.push({ ...b, color: cs.backgroundColor });
      if (el.dataset.pdf === 'frame') frames.push({ ...b, line: parseFloat(cs.borderTopWidth), color: cs.borderTopColor });
      if (el.dataset.pdf === 'img' && el.naturalWidth) {
        const s = Math.min(b.w / el.naturalWidth, b.h / el.naturalHeight);
        const w = el.naturalWidth * s, h = el.naturalHeight * s;
        images.push({ el, x: b.x + (b.w - w) / 2, y: el.id === 'letterhead' ? b.y : b.y + (b.h - h) / 2, w, h });
      }
    });

    const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const segmenter = new Intl.Segmenter('bn', { granularity: 'grapheme' });
    let node;
    while ((node = walker.nextNode())) {
      const el = node.parentElement;
      if (el.closest('[data-nopdf]') || !visible(el)) continue;
      const cs = getComputedStyle(el);
      const size = parseFloat(cs.fontSize);
      const weight = Number(cs.fontWeight);
      const bangla = weight >= 600 ? 'B' : 'R';
      const tinos = /^["']?Tinos/.test(cs.fontFamily);
      const add = (start, end) => {
        range.setStart(node, start);
        range.setEnd(node, end);
        const list = [...range.getClientRects()].filter(r => r.width > 0);
        if (list.length !== 1) return false;
        const text = node.data.slice(start, end);
        let key = /^[\x21-\x7e]+$/.test(text) ? (weight >= 600 ? 'T' : 'TR') : bangla;
        if (key[0] === 'T' && shape('T', text).some(g => g.g === 0)) key = bangla;
        const f = engine.fonts[key], b = box(list[0]);
        words.push({
          text, key, size, x: b.x, color: cs.color,
          base: b.y + b.h * f.asc / (f.asc + f.desc),
          spacing: parseFloat(cs.letterSpacing) || 0,
        });
        return true;
      };
      // ইংরেজি ও বাংলা অংশ আলাদা করে, যাতে ইংরেজি Times New Roman-ধাঁচে বসে
      for (const m of node.data.matchAll(/[\x21-\x7e]+|[^\s\x21-\x7e]+/g)) {
        if (add(m.index, m.index + m[0].length)) continue;
        for (const g of segmenter.segment(m[0])) add(m.index + g.index, m.index + g.index + g.segment.length);
      }
    }
    return { words, rects, frames, images };
  }

  async function jpeg(img) {
    const c = document.createElement('canvas');
    const scale = Math.min(1, 2480 / img.naturalWidth);
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.95));
    return { w: c.width, h: c.height, bytes: new Uint8Array(await blob.arrayBuffer()) };
  }

  async function deflate(bytes) {
    if (!('CompressionStream' in window)) return { bytes, filter: '' };
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    return { bytes: new Uint8Array(await new Response(stream).arrayBuffer()), filter: '/Filter /FlateDecode' };
  }

  async function build(page, { qr, qrBox, watermark, title }) {
    await load();
    await document.fonts.ready;
    const { fonts } = engine;
    const data = collect(page);
    const S = 595.276 / page.offsetWidth, H = 841.89;
    const X = x => num(x * S), Y = y => num(H - y * S);
    const used = {};           // font key -> Map(glyph -> unicode)
    let ops = '';

    const fillRect = (x, y, w, h) => `${X(x)} ${Y(y + h)} ${num(w * S)} ${num(h * S)} re\n`;

    function drawText(w, angle = 0) {
      const f = fonts[w.key], glyphs = shape(w.key, w.text), unit = w.size / f.upem;
      const map = used[w.key] || (used[w.key] = new Map());
      const starts = [...new Set(glyphs.map(g => g.cl))].sort((a, b) => a - b);
      const cos = Math.cos(angle), sin = Math.sin(angle);
      let pen = 0;
      ops += `/Span <</ActualText <feff${utf16(w.text)}>>> BDC\nBT /F${w.key} ${num(w.size * S)} Tf ${rgb(w.color)} rg\n`;
      glyphs.forEach((g, i) => {
        if (!map.has(g.g)) {
          const next = starts[starts.indexOf(g.cl) + 1];
          const first = i === 0 || glyphs[i - 1].cl !== g.cl;
          map.set(g.g, first ? w.text.slice(g.cl, next === undefined ? w.text.length : next) : '');
        }
        const dx = pen + g.dx * unit, dy = g.dy * unit;   // dy: উপরের দিক ধনাত্মক
        const x = w.x + dx * cos + dy * sin;
        const y = w.base + dx * sin - dy * cos;
        ops += `${num(cos)} ${num(-sin)} ${num(sin)} ${num(cos)} ${X(x)} ${Y(y)} Tm <${hex4(g.g)}> Tj\n`;
        pen += g.ax * unit + w.spacing;
      });
      ops += 'ET\nEMC\n';
    }

    // ছবি: আগে letterhead/logo, তার উপরে লেখা
    const images = [];
    for (const [i, im] of data.images.entries()) {
      images.push(await jpeg(im.el));
      ops += `q ${num(im.w * S)} 0 0 ${num(im.h * S)} ${X(im.x)} ${Y(im.y + im.h)} cm /Im${i} Do Q\n`;
    }
    data.frames.forEach(r => {
      const half = r.line / 2;
      ops += `${rgb(r.color)} RG ${num(r.line * S)} w ` + fillRect(r.x + half, r.y + half, r.w - r.line, r.h - r.line) + 'S\n';
    });
    data.rects.forEach(r => { ops += `${rgb(r.color)} rg ` + fillRect(r.x, r.y, r.w, r.h) + 'f\n'; });
    data.words.forEach(w => drawText(w));

    if (qr && qrBox) {
      const { n, squares, lines } = qrShape(qr), quiet = 2, m = qrBox.w / (n + quiet * 2);
      const px = x => qrBox.x + (x + quiet) * m, py = y => qrBox.y + (y + quiet) * m;
      ops += '0 0 0 rg\n';
      squares.forEach(([x, y]) => { ops += fillRect(px(x), py(y), m, m); });
      ops += `f q 0 0 0 RG 1 J ${num(m * S)} w\n`;
      lines.forEach(([a, b, c, d]) => { ops += `${X(px(a))} ${Y(py(b))} m ${X(px(c))} ${Y(py(d))} l\n`; });
      ops += 'S Q\n';
    }

    // Watermark: সেটিংসে চালু থাকলে
    if (watermark) {
      const size = 62, angle = -Math.PI / 4.5;
      const advance = shape('B', watermark).reduce((s, g) => s + g.ax, 0) * size / fonts.B.upem;
      ops += 'q /GSw gs\n';
      drawText({
        text: watermark, key: 'B', size, spacing: 0, color: 'rgb(200,30,30)',
        x: page.offsetWidth / 2 - Math.cos(angle) * advance / 2,
        base: page.offsetHeight / 2 - Math.sin(angle) * advance / 2 + 30,
      }, angle);
      ops += 'Q\n';
    }

    // ---- PDF ফাইল গঠন ----
    const enc = new TextEncoder();
    const objects = [];
    const reserve = () => objects.push(null);
    const set = (id, dict, stream) => { objects[id - 1] = { dict, stream }; return id; };
    const add = (dict, stream) => set(reserve(), dict, stream);
    const addStream = async (dict, bytes) => {
      const z = await deflate(bytes);
      return add(`<<${dict} ${z.filter} /Length ${z.bytes.length}>>`, z.bytes);
    };
    const catalog = reserve(), pages = reserve(), pageId = reserve();
    const content = await addStream('', enc.encode(ops));

    let fontRes = '';
    for (const [key, map] of Object.entries(used)) {
      const f = fonts[key], k = 1000 / f.upem, raw = new Uint8Array(f.data);
      const file = await addStream(`/Length1 ${raw.length}`, raw);
      const desc = add(`<</Type /FontDescriptor /FontName /${f.name} /Flags 4 /FontBBox [${f.bbox.map(v => Math.round(v * k)).join(' ')}] /ItalicAngle 0 /Ascent ${Math.round(f.asc * k)} /Descent ${-Math.round(f.desc * k)} /CapHeight 700 /StemV 80 /FontFile2 ${file} 0 R>>`);
      const widths = [...map.keys()].sort((a, b) => a - b).map(g => `${g} [${num(f.width(g) * k)}]`).join(' ');
      const cid = add(`<</Type /Font /Subtype /CIDFontType2 /BaseFont /${f.name} /CIDSystemInfo <</Registry (Adobe) /Ordering (Identity) /Supplement 0>> /FontDescriptor ${desc} 0 R /CIDToGIDMap /Identity /W [${widths}]>>`);
      const pairs = [...map].filter(([, t]) => t).map(([g, t]) => `<${hex4(g)}> <${utf16(t)}>`);
      let chunks = '';
      for (let i = 0; i < pairs.length; i += 100) {
        const part = pairs.slice(i, i + 100);
        chunks += `${part.length} beginbfchar\n${part.join('\n')}\nendbfchar\n`;
      }
      const cmap = await addStream('', enc.encode(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo <</Registry (Adobe) /Ordering (UCS) /Supplement 0>> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n${chunks}endcmap CMapName currentdict /CMap defineresource pop end end`));
      const font = add(`<</Type /Font /Subtype /Type0 /BaseFont /${f.name} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${cmap} 0 R>>`);
      fontRes += `/F${key} ${font} 0 R `;
    }

    let imageRes = '';
    images.forEach((im, i) => {
      const id = add(`<</Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length}>>`, im.bytes);
      imageRes += `/Im${i} ${id} 0 R `;
    });

    set(catalog, `<</Type /Catalog /Pages ${pages} 0 R /Lang (bn-BD) /ViewerPreferences <</DisplayDocTitle true>>>>`);
    set(pages, `<</Type /Pages /Kids [${pageId} 0 R] /Count 1>>`);
    set(pageId, `<</Type /Page /Parent ${pages} 0 R /MediaBox [0 0 595.276 ${H}] /Contents ${content} 0 R /Resources <</Font <<${fontRes}>> /XObject <<${imageRes}>> /ExtGState <</GSw <</ca 0.16>>>>>>>>`);
    const info = add(`<</Title <feff${utf16(title)}> /Producer (Smart Certificate Pad)>>`);

    const parts = [], offsets = [];
    let length = 0;
    const push = v => { const b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); length += b.length; };
    push('%PDF-1.7\n'); push(new Uint8Array([37, 226, 227, 207, 211, 10]));
    objects.forEach((o, i) => {
      offsets.push(length);
      push(`${i + 1} 0 obj\n${o.dict}\n`);
      if (o.stream) { push('stream\n'); push(o.stream); push('\nendstream\n'); }
      push('endobj\n');
    });
    const xref = length;
    push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
    push(`trailer\n<</Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R>>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  return { load, build };
})();
