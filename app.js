'use strict';
/* Verso : lecteur personnel.
   Tout est stocké sur l'appareil (IndexedDB). Rien n'est envoyé nulle part. */

/* ================= utilitaires ================= */
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ext = n => (n.split('.').pop() || '').toLowerCase();
const baseName = n => n.replace(/\.[^.]+$/, '');
const slug = s => (s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')) || 'histoire';
const natural = (a, b) => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' });

const ICONS = {
  back: 'M15 5l-7 7 7 7', chev: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18',
  note: '<path d="M4 20l1.1-4.2L16.6 4.3a2.1 2.1 0 013 3L8.2 18.9z"/><path d="M14.6 6.3l3 3"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  music: '<path d="M9 18V6.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.6"/>',
  skip: '<path d="M6 5.5v13l9-6.5z" fill="currentColor"/><path d="M18.5 5.5v13"/>',
  spark: '<path d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9z"/><path d="M19 3v4M17 5h4"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7"/>',
  del: '<path d="M9.5 5.5H19a1.5 1.5 0 011.5 1.5v10a1.5 1.5 0 01-1.5 1.5H9.5L3.5 12z"/><path d="M12.5 9.5l4.5 5M17 9.5l-4.5 5"/>'
};
const svg = (n, s = 22) => {
  const d = ICONS[n];
  return `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.startsWith('<') ? d : `<path d="${d}"/>`}</svg>`;
};
const ORN = '<svg viewBox="0 0 160 14" fill="none" aria-hidden="true"><path d="M0 7h64M96 7h64" stroke="currentColor" stroke-width="1"/><path d="M80 1.5l5.5 5.5-5.5 5.5L74.5 7z" fill="currentColor"/><circle cx="68" cy="7" r="1.4" fill="currentColor"/><circle cx="92" cy="7" r="1.4" fill="currentColor"/></svg>';

let toastTimer;
function toast(msg, ms = 3400) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

/* ================= thèmes ================= */
const PALETTES = {
  velours: { name: 'Velours', dark: 1, bg: '#2b0f1b', bg2: '#3a1727', page: '#33131f', ink: '#f5e6e1', ink2: '#c9a9a6', accent: '#e08f9a', gold: '#d9b47a' },
  rose: { name: 'Rose poudré', dark: 0, bg: '#f9ece8', bg2: '#fff7f4', page: '#fffaf7', ink: '#3c1e27', ink2: '#7a545e', accent: '#b3465c', gold: '#9a7235' },
  prune: { name: 'Nuit prune', dark: 1, bg: '#1c1027', bg2: '#2a1938', page: '#231430', ink: '#f0e4f3', ink2: '#b9a0c4', accent: '#cf8fdb', gold: '#e3bd8c' },
  ivoire: { name: 'Ivoire doré', dark: 0, bg: '#f2e9da', bg2: '#fbf7ef', page: '#fcf8f0', ink: '#3b2a22', ink2: '#6f5a49', accent: '#8f3a48', gold: '#8f6a28' },
  braise: { name: 'Braise', dark: 1, bg: '#1d0e0c', bg2: '#2c1512', page: '#241210', ink: '#f6e5dc', ink2: '#c9a597', accent: '#e26d55', gold: '#e0b070' }
};
/* k = facteur de taille pour que chaque police de titre ait une présence comparable */
const TITLE_FONTS = { 'Great Vibes': 1, 'Dancing Script': .85, 'Italiana': .72, 'Playfair Display': .58, 'Cormorant Garamond': .72 };
const BODY_FONTS = ['Cormorant Garamond', 'EB Garamond', 'Lora', 'Playfair Display', 'Dancing Script'];
const DEF = { title: 'Mes lectures', sub: '', lockName: 'Verso', palette: 'velours', tf: 'Great Vibes', bf: 'Cormorant Garamond', size: 21, lh: 1.55, hero: null, vol: .5, airy: true, seeded: false, fx: 'book', lockNow: false, musicOff: false };

let P = { ...DEF };
const S = { stories: [], images: new Map(), sig: new Map(), tracks: [], notes: [] };

function applyTheme() {
  const p = PALETTES[P.palette] || PALETTES.velours, r = document.documentElement.style;
  for (const k of ['bg', 'bg2', 'page', 'ink', 'ink2', 'accent', 'gold']) r.setProperty('--' + k, p[k]);
  r.setProperty('--tf', `'${P.tf}',cursive`);
  r.setProperty('--tk', TITLE_FONTS[P.tf] || 1);
  r.setProperty('--bf', `'${P.bf}',Georgia,serif`);
  r.colorScheme = p.dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = p.bg;
}
function applyLockName() { const n = (P.lockName || '').trim() || 'Verso'; $('#lkTitle').textContent = n; $('#curTitle').textContent = n; }
function applyHome() {
  $('#heroTitle').textContent = P.title || 'Mes lectures';
  applyLockName();
  $('#heroSub').textContent = P.sub || '';
  $('#heroSub').hidden = !P.sub;
  const h = $('#hero'), u = P.hero && urlOf(P.hero);
  h.classList.toggle('photo', !!u);
  if (u) h.style.setProperty('--photo', `url("${u}")`); else h.style.removeProperty('--photo');
}
let saveT;
function savePrefs() { clearTimeout(saveT); saveT = setTimeout(() => dbPut('settings', { id: 'prefs', ...P }), 300); }

/* ================= base locale (IndexedDB) ================= */
let db = null;
const mem = { stories: new Map(), images: new Map(), music: new Map(), settings: new Map(), notes: new Map() };
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
function openDB() {
  return new Promise((res, rej) => {
    try {
      const r = indexedDB.open('verso', 2);
      r.onupgradeneeded = () => { for (const n of ['stories', 'images', 'music', 'settings', 'notes']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
    } catch (e) { rej(e); }
  });
}
const store = (n, m = 'readonly') => db.transaction(n, m).objectStore(n);
async function dbAll(n) { return db ? req(store(n).getAll()) : [...mem[n].values()]; }
async function dbPut(n, o) { if (!db) { mem[n].set(o.id, o); return; } try { await req(store(n, 'readwrite').put(o)); } catch (e) { toast('Enregistrement impossible : espace insuffisant ?'); } }
async function dbDel(n, id) { if (!db) { mem[n].delete(id); return; } await req(store(n, 'readwrite').delete(id)); }

/* ================= images ================= */
const urlCache = new Map();
function urlOf(id) {
  if (!id || !S.images.has(id)) return null;
  if (!urlCache.has(id)) urlCache.set(id, URL.createObjectURL(S.images.get(id)));
  return urlCache.get(id);
}
async function putImage(id, blob, osz) {
  if (urlCache.has(id)) { URL.revokeObjectURL(urlCache.get(id)); urlCache.delete(id); }
  S.images.set(id, blob); if (osz) S.sig.set(id, osz); await dbPut('images', { id, blob, osz });
}
async function dropImages(prefix) {
  for (const id of [...S.images.keys()]) if (id.startsWith(prefix)) {
    if (urlCache.has(id)) { URL.revokeObjectURL(urlCache.get(id)); urlCache.delete(id); }
    S.images.delete(id); S.sig.delete(id); await dbDel('images', id);
  }
}
async function shrink(file, max = 1600) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file);
    const r = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (r === 1 && file.size < 900e3) { bmp.close && bmp.close(); return file; }
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
    return await new Promise(res => c.toBlob(b => res(b || file), 'image/jpeg', .86));
  } catch { return file; }
}
function b64ToBlob(b64, type) {
  const bin = atob(b64), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type });
}

/* ================= lecture des fichiers ================= */
const TEXT_EXT = ['txt', 'md', 'markdown', 'docx', 'html', 'htm'], IMG_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif'], AUD_EXT = ['mp3', 'm4a', 'ogg', 'oga', 'wav', 'aac', 'opus', 'flac'];
const ACCEPT_ALL = '.docx,.txt,.md,.markdown,.html,.htm,.zip,.jpg,.jpeg,.png,.webp,.gif,.mp3,.m4a,.ogg,.wav,.aac,.opus,.flac,image/*,audio/*';
const trackId = n => 'm_' + slug(baseName(n));

function pick(accept, multiple = true) {
  return new Promise(res => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept; i.multiple = multiple; i.style.display = 'none';
    document.body.appendChild(i);
    LK.picking = true; setTimeout(() => { LK.picking = false; }, 180000); /* le sélecteur d'Android met l'appli en arrière-plan : pas de verrouillage au retour */
    const done = files => { res(files); i.remove(); setTimeout(() => { LK.picking = false; }, 2500); };
    i.onchange = () => done([...i.files]);
    i.oncancel = () => done([]);
    i.click();
  });
}
/* Ouvre les zip. Les musiques déjà présentes ne sont même pas extraites : c'est ce qui fait gagner du temps. */
async function expand(files, rep) {
  const out = [];
  for (const f of files) {
    if (ext(f.name) === 'zip') {
      if (!window.JSZip) { toast('Le module zip n’a pas pu se charger. Réessaie avec une connexion.'); continue; }
      const z = await JSZip.loadAsync(f);
      for (const e of Object.values(z.files)) {
        const name = e.name.split('/').pop();
        if (e.dir || !name || name.startsWith('.') || name.startsWith('~$') || e.name.includes('__MACOSX')) continue;
        if (AUD_EXT.includes(ext(name)) && S.tracks.some(t => t.id === trackId(name))) { rep.same++; continue; }
        out.push(new File([await e.async('blob')], name));
      }
    } else if (!f.name.startsWith('~$')) out.push(f);
  }
  return out;
}
function decodeText(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
  catch { try { return new TextDecoder('windows-1252').decode(buf); } catch { return new TextDecoder().decode(buf); } }
}
async function sha(buf) {
  try { return [...new Uint8Array(await crypto.subtle.digest('SHA-1', buf))].map(b => b.toString(16).padStart(2, '0')).join(''); }
  catch { return buf.byteLength + ':' + new Uint8Array(buf.slice(0, 64)).join(','); }
}

/* --- texte brut et markdown léger --- */
function inlineMd(s) {
  return esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(«])\*([^*\n]+)\*(?=[\s).,;:!?»]|$)/g, '$1<em>$2</em>')
    .replace(/(^|[\s(«])_([^_\n]+)_(?=[\s).,;:!?»]|$)/g, '$1<em>$2</em>');
}
/* Coupe un très long paragraphe en blocs de lecture plus aérés, aux fins de phrases. */
function splitLong(raw) {
  if (raw.length <= 800) return [raw];
  const sent = raw.match(/[^.!?…]+[.!?…]+["»”)]*\s*|[^.!?…]+$/g) || [raw];
  const out = []; let cur = '';
  for (const s of sent) { cur += s; if (cur.length > 420) { out.push(cur.trim()); cur = ''; } }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function parsePlain(text, airy) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').split('\n');
  const hasBlank = /\n\s*\n/.test(text.trim());
  const blocks = []; let title = null, buf = [];
  const flush = () => {
    if (!buf.length) return;
    const raw = buf.join('\n'); buf = [];
    for (const part of (airy ? splitLong(raw) : [raw])) blocks.push({ t: 'p', x: inlineMd(part).replace(/\n/g, '<br>') });
  };
  for (const ln of lines) {
    const t = ln.trim(); let m;
    if (!t) { flush(); continue; }
    if ((m = t.match(/^(#{1,6})\s+(.*)$/))) {
      flush();
      if (m[1].length === 1 && !title && !blocks.length) title = m[2].trim(); else blocks.push({ t: 'h', x: inlineMd(m[2]) });
    } else if ((m = t.match(/^!\[[^\]]*\]\(([^)]+)\)$/) || t.match(/^\[image\s*:\s*([^\]]+)\]$/i))) {
      flush(); blocks.push({ t: 'img', id: m[1].split('/').pop().trim().toLowerCase() });
    } else { buf.push(t); if (!hasBlank) flush(); }
  }
  flush();
  return { title, blocks };
}

/* --- ligne « [disponible: 14/02/2027] » ou « [disponible: 14/02/2027 18:00] » : histoire cachée jusqu'à cette date --- */
const UNLOCK_RE = /^\s*\[\s*disponible\s*:\s*(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})(?:\s+(?:à\s+)?(\d{1,2})\s*[:hH]\s*(\d{2})?)?\s*\]\s*$/i;
function parseUnlock(line) {
  const m = UNLOCK_RE.exec(String(line).replace(/\u00a0/g, ' ')); if (!m) return null;
  const d = +m[1], mo = +m[2], y = +m[3], h = +(m[4] || 0), mi = +(m[5] || 0);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const t = new Date(y, mo - 1, d, h, mi, 0, 0).getTime();
  return isNaN(t) ? null : t;
}
function takeUnlockText(text) {
  const lines = text.split(/\r?\n/); let seen = 0;
  for (let i = 0; i < lines.length && seen < 3; i++) {
    if (!lines[i].trim()) continue; seen++;
    const u = parseUnlock(lines[i]);
    if (u != null) { lines.splice(i, 1); return { text: lines.join('\n'), unlock: u }; }
  }
  return { text, unlock: null };
}

/* --- HTML (Word converti, ou fichier .html) --- */
function inl(n) {
  let s = '';
  n.childNodes.forEach(c => {
    if (c.nodeType === 3) s += esc(c.nodeValue);
    else if (c.nodeType === 1) {
      const t = c.tagName;
      if (t === 'EM' || t === 'I') s += '<em>' + inl(c) + '</em>';
      else if (t === 'STRONG' || t === 'B') s += '<strong>' + inl(c) + '</strong>';
      else if (t === 'BR') s += '<br>';
      else if (t !== 'IMG' && t !== 'SCRIPT' && t !== 'STYLE') s += inl(c);
    }
  });
  return s;
}
function walk(node, out, airy) {
  for (const n of node.children) {
    const tag = n.tagName;
    if (/^H[1-6]$/.test(tag)) { const x = inl(n).trim(); if (x) out.push({ t: 'h', x, lvl: +tag[1] }); }
    else if (tag === 'P' || tag === 'DIV' && !n.querySelector('p,h1,h2,h3,ul,ol,div')) {
      const x = inl(n).trim();
      if (x) { for (const part of (airy && !x.includes('<') ? splitLong(x) : [x])) out.push({ t: 'p', x: part }); }
      n.querySelectorAll('img').forEach(i => out.push({ t: 'img', src: i.getAttribute('src') }));
    } else if (tag === 'UL' || tag === 'OL') {
      [...n.children].forEach(li => { const x = inl(li).trim(); if (x) out.push({ t: 'p', x: '• ' + x }); });
    } else if (tag === 'IMG') out.push({ t: 'img', src: n.getAttribute('src') });
    else if (n.children.length) walk(n, out, airy);
  }
}
async function blocksFromHtml(html, id, airy) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = []; walk(doc.body, out, airy);
  let unlock = null;
  for (let i = 0, seen = 0; i < out.length && seen < 3; i++) {
    if (out[i].t !== 'p') continue; seen++;
    const u = parseUnlock(out[i].x.replace(/<[^>]+>/g, ''));
    if (u != null) { unlock = u; out.splice(i, 1); break; }
  }
  let n = 0;
  for (const b of out) if (b.t === 'img') {
    const m = /^data:([^;]+);base64,(.*)$/.exec(b.src || '');
    if (!m) { b.skip = true; continue; }
    const blob = await shrink(new File([b64ToBlob(m[2], m[1])], 'i', { type: m[1] }));
    const iid = `${id}__img${++n}.${blob.type === 'image/png' ? 'png' : 'jpg'}`;
    await putImage(iid, blob); b.id = iid; delete b.src;
  }
  /* une ligne « [image: nom.jpg] » dans un Word ou un HTML appelle une image placée à côté du fichier */
  for (const b of out) if (b.t === 'p') {
    const m = b.x.replace(/<[^>]+>/g, '').trim().match(/^\[image\s*:\s*([^\]]+)\]$/i);
    if (m) { delete b.x; b.t = 'img'; b.id = m[1].trim().split('/').pop().toLowerCase(); }
  }
  const blocks = out.filter(b => !b.skip);
  let title = null;
  const f = blocks[0];
  if (f && f.t === 'h' && f.lvl <= 2 && blocks.length > 1) { title = f.x.replace(/<[^>]+>/g, ''); blocks.shift(); }
  return { title, unlock, blocks: blocks.map(({ lvl, ...r }) => r) };
}
async function parseDocx(buf, id, airy) {
  if (!window.mammoth) throw new Error('Le lecteur Word n’est pas chargé (connexion nécessaire une première fois).');
  const res = await mammoth.convertToHtml({ arrayBuffer: buf }, {
    convertImage: mammoth.images.imgElement(img => img.read('base64').then(b => ({ src: `data:${img.contentType};base64,${b}` })))
  });
  return blocksFromHtml(res.value, id, airy);
}

const countWords = blocks => blocks.reduce((n, b) => n + (b.t === 'img' ? 0 : b.x.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length), 0);
const cleanTitle = s => s.replace(/^\s*\d+\s*[-_.)]\s*/, '').replace(/[_]+/g, ' ').trim() || s;

/* ================= fichier « Personnalisé » ================= */
/* Un fichier nommé « Personnalisé » (.docx ou .txt), glissé dans le zip avec les histoires, règle l'accueil :
   une ligne par réglage, « Réglage : valeur ». Il n'est pris en compte que si l'accueil est encore dans son état
   d'origine, pour ne jamais écraser des réglages faits ensuite à la main. Les polices et le code ne passent pas par là. */
const foldKey = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
const isPerso = name => /^personnalis|^perso$/.test(foldKey(baseName(name)));
async function persoText(f, buf) {
  if (ext(f.name) === 'docx') return (await mammoth.extractRawText({ arrayBuffer: buf })).value;
  return decodeText(buf);
}
async function applyPerso(text, rep) {
  const put = {}, warn = [];
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([^:：=]{2,40}?)\s*[:：=]\s*(.+?)\s*$/.exec(line);
    if (!m || /^\s*(#|\/\/)/.test(line)) continue;
    const k = foldKey(m[1]), v = m[2].trim(), fv = foldKey(v);
    if (/^titre(delaccueil)?$/.test(k)) put.title = v;
    else if (/^soustitre/.test(k)) put.sub = v;
    else if (/^(nom|ecran|nomecrancode|nomsurlecrandu?code|nomdelapplication?|application)/.test(k)) put.lockName = v;
    else if (/^(couleur|palette|theme)/.test(k)) {
      const hit = Object.entries(PALETTES).find(([id, pl]) => foldKey(pl.name) === fv || id === fv);
      if (hit) put.palette = hit[0]; else warn.push('couleurs « ' + v + ' »');
    }
    else if (/^(photo|image)/.test(k)) put.photo = v;
    else if (/^verrou/.test(k)) put.lockNow = /veille|immediat|aussitot/.test(fv) ? true : /minute/.test(fv) ? false : (warn.push('verrouillage « ' + v + ' »'), undefined);
    else if (/^(page|effet|tourn)/.test(k)) { const x = /livre/.test(fv) ? 'book' : /gliss|diapo/.test(fv) ? 'slide' : null; if (x) put.fx = x; else warn.push('pages « ' + v + ' »'); }
  }
  let photoKey = null;
  if ('photo' in put) {
    const w = foldKey(baseName(put.photo));
    photoKey = [...S.images.keys()].find(k => foldKey(baseName(k)) === w && !k.startsWith('accueil__')) || null;
    if (!photoKey) warn.push('photo « ' + put.photo + ' » introuvable dans le zip');
  } else {
    photoKey = [...S.images.keys()].find(k => foldKey(baseName(k)) === 'accueil') || null;
  }
  for (const k of ['title', 'sub', 'lockName', 'palette', 'lockNow', 'fx']) if (put[k] !== undefined) P[k] = put[k];
  if (photoKey) P.hero = photoKey;
  applyTheme(); applyHome(); applyFx(); savePrefs();
  rep.perso = true; rep.persoWarn = warn;
}

/* ================= import ================= */
/* Idempotent : un fichier identique à celui déjà importé est reconnu (empreinte) et sauté.
   Réimporter le zip global après avoir ajouté une histoire ne retraite donc que la nouveauté. */
async function importFiles(raw) {
  if (!raw || !raw.length) return;
  toast('Lecture des fichiers…', 60000);
  const rep = { add: 0, upd: 0, same: 0, img: 0, mus: 0, err: [] };
  let files;
  try { files = await expand([...raw], rep); } catch (e) { toast('Ce fichier zip n’a pas pu être ouvert.'); return; }
  const imgs = files.filter(f => IMG_EXT.includes(ext(f.name)));
  const auds = files.filter(f => AUD_EXT.includes(ext(f.name)));
  const persoF = files.find(f => TEXT_EXT.includes(ext(f.name)) && isPerso(f.name));
  const txts = files.filter(f => TEXT_EXT.includes(ext(f.name)) && f !== persoF);
  const total = imgs.length + auds.length + txts.length; let n = 0;
  const step = () => { n++; if (n % 2 === 0 || n === total) toast(`Import en cours… ${n} sur ${total}`, 60000); };

  for (const f of imgs) {
    try {
      const id = f.name.toLowerCase();
      if (S.sig.get(id) === f.size) rep.same++; else { await putImage(id, await shrink(f), f.size); rep.img++; }
    } catch { rep.err.push(f.name); }
    step();
  }
  for (const f of auds) {
    try {
      const id = trackId(f.name);
      if (S.tracks.some(t => t.id === id)) rep.same++;
      else { const t = { id, name: baseName(f.name), blob: f }; S.tracks.push(t); await dbPut('music', t); rep.mus++; }
    } catch { rep.err.push(f.name); }
    step();
  }
  for (const f of txts) {
    try {
      const key = baseName(f.name), id = slug(key), e = ext(f.name);
      const old = S.stories.find(s => s.id === id);
      const buf = await f.arrayBuffer();
      const sig = (await sha(buf)) + (P.airy ? 'a' : 'b');
      if (old && old.sig === sig) { rep.same++; step(); continue; }
      await dropImages(id + '__img');
      let r;
      if (e === 'docx') r = await parseDocx(buf, id, P.airy);
      else if (e === 'html' || e === 'htm') r = await blocksFromHtml(decodeText(buf), id, P.airy);
      else { const tk = takeUnlockText(decodeText(buf)); r = parsePlain(tk.text, P.airy); r.unlock = tk.unlock; }
      if (!r.blocks.length) { rep.err.push(f.name + ' (vide)'); step(); continue; }
      const st = {
        id, key, sig, title: r.title || cleanTitle(key), blocks: r.blocks, words: countWords(r.blocks),
        cover: old ? old.cover : null, pos: old ? old.pos : 0, added: old ? old.added : Date.now(), updated: Date.now(),
        unlock: r.unlock || null,
        fresh: !r.unlock ? false : (old && old.unlock === r.unlock ? !!old.fresh : true)
      };
      S.stories = S.stories.filter(s => s.id !== id); S.stories.push(st);
      await dbPut('stories', st);
      old ? rep.upd++ : rep.add++;
    } catch (e) { rep.err.push(f.name + ' : ' + e.message); }
    step();
  }
  if (persoF) {
    try {
      /* règle : le fichier ne compte que si aucun réglage n'a quitté sa valeur d'origine */
      const intact = ['title', 'sub', 'lockName', 'palette', 'hero', 'lockNow', 'fx'].every(k => (P[k] ?? null) === (DEF[k] ?? null));
      if (intact) await applyPerso(await persoText(persoF, await persoF.arrayBuffer()), rep);
      else rep.persoSkip = true;
    } catch (e) { rep.err.push(persoF.name + ' : ' + e.message); }
  }
  /* une image qui porte le nom d'une histoire devient sa couverture */
  for (const s of S.stories) {
    if (s.cover && S.images.has(s.cover)) continue;
    const want = s.key.toLowerCase();
    let hit = [...S.images.keys()].find(k => k.replace(/\.[^.]+$/, '') === want);
    const n = numOf(s.key);
    if (!hit && n) hit = [...S.images.keys()].find(k => { const m = /^0*(\d+)\.[a-z0-9]{2,5}$/i.exec(k); return m && m[1] === n; });
    if (hit) { s.cover = hit; await dbPut('stories', s); }
  }
  renderHome(); if (SH.kind === 'music' && SH.cur) SH.cur.refresh();
  const bits = [];
  if (rep.add) bits.push(`${rep.add} histoire${rep.add > 1 ? 's' : ''} ajoutée${rep.add > 1 ? 's' : ''}`);
  if (rep.upd) bits.push(`${rep.upd} mise${rep.upd > 1 ? 's' : ''} à jour`);
  if (rep.img) bits.push(`${rep.img} image${rep.img > 1 ? 's' : ''}`);
  if (rep.mus) bits.push(`${rep.mus} musique${rep.mus > 1 ? 's' : ''}`);
  if (rep.perso) bits.push('personnalisation appliquée');
  let msg = bits.join(', ') || 'Rien de nouveau.';
  if (rep.same) msg += ` ${rep.same} élément${rep.same > 1 ? 's' : ''} déjà à jour.`;
  if (rep.persoSkip) msg += ' Personnalisé ignoré : l’accueil a déjà été réglé.';
  if (rep.persoWarn && rep.persoWarn.length) msg += ` À corriger dans Personnalisé : ${rep.persoWarn.join(' ; ')}.`;
  if (rep.err.length) msg += ` Non lus : ${rep.err.slice(0, 2).join(' ; ')}${rep.err.length > 2 ? '…' : ''}`;
  toast(msg, 5600);
}

/* ================= accueil ================= */
function sorted() { return [...S.stories].sort((a, b) => natural(a.key, b.key)); }
const isLocked = s => !!(s.unlock && s.unlock > Date.now());
function fmtWhen(ts) {
  const d = new Date(ts), now = new Date();
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const n = Math.round((day(d) - day(now)) / 864e5);
  const hh = d.getHours(), mm = d.getMinutes();
  const hour = (hh || mm) ? ` à ${hh} h${mm ? ' ' + String(mm).padStart(2, '0') : ''}` : '';
  if (n <= 0) return `aujourd’hui${hour || ' à minuit'}`;
  if (n === 1) return `demain${hour}`;
  const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
  return `le ${date}${hour}${n >= 2 ? ` (dans ${n} jours)` : ''}`;
}
let unlockTimer = 0;
function scheduleUnlock() {
  clearTimeout(unlockTimer);
  const next = Math.min(...S.stories.filter(isLocked).map(s => s.unlock));
  if (!isFinite(next)) return;
  unlockTimer = setTimeout(() => {
    renderHome();
    if (!LK.locked) toast('Une nouvelle histoire est disponible.', 5000);
  }, Math.min(next - Date.now() + 400, 2e9));
}
const VERSION = '1.4', VERSION_DATE = '24/12/2026';
function renderHome() {
  $('#verNote').textContent = 'Version ' + VERSION + ' · ' + VERSION_DATE;
  const ul = $('#list'); ul.innerHTML = '';
  const list = sorted();
  $('#empty').hidden = list.length > 0;
  const hidden = list.filter(isLocked).length, shown = list.length - hidden;
  $('#shelfCount').textContent = list.length ? `${shown} histoire${shown > 1 ? 's' : ''}${hidden ? ` · ${hidden} à venir` : ''}` : '';
  const nextLocked = list.filter(isLocked).sort((a, b) => a.unlock - b.unlock)[0];
  for (const s of list) {
    const li = el('li');
    if (isLocked(s) && s === nextLocked) {
      const cu = s.cover && urlOf(s.cover);
      li.innerHTML = `<button class="card lockcard teaser" data-locked="${s.id}" aria-label="${esc(s.title)}, disponible ${fmtWhen(s.unlock)}">
          <span class="thumb${cu ? ' img' : ''}" ${cu ? `style="background-image:url('${cu}')"` : ''}>${cu ? '' : esc((s.title[0] || '').toUpperCase())}<i class="padlock">${svg('lock', 16)}</i></span>
          <span class="txt"><b>${esc(s.title)}</b><small><span class="soon">Prochaine histoire</span> · Disponible ${fmtWhen(s.unlock)}</small></span></button>
        <button class="more" data-more="${s.id}" aria-label="Options de ${esc(s.title)}">${svg('more')}</button>`;
      ul.appendChild(li); continue;
    }
    if (isLocked(s)) {
      li.innerHTML = `<button class="card lockcard" data-locked="${s.id}" aria-label="Histoire cachée, disponible ${fmtWhen(s.unlock)}">
          <span class="thumb">${svg('lock', 26)}</span>
          <span class="txt"><b>Une histoire arrive</b><small>Disponible ${fmtWhen(s.unlock)}</small></span></button>
        <button class="more" data-more="${s.id}" aria-label="Options de l’histoire cachée">${svg('more')}</button>`;
      ul.appendChild(li); continue;
    }
    const mins = Math.max(1, Math.round(s.words / 200));
    const state = s.fresh ? 'Nouvelle' : s.pos > .97 ? 'Lue' : s.pos > .02 ? `Reprise à ${Math.round(s.pos * 100)} %` : 'Nouvelle';
    const cu = s.cover && urlOf(s.cover);
    li.innerHTML = `<button class="card" data-open="${s.id}">
        <span class="thumb${cu ? ' img' : ''}" ${cu ? `style="background-image:url('${cu}')"` : ''}>${esc((s.title[0] || '').toUpperCase())}</span>
        <span class="txt"><b>${esc(s.title)}${s.fresh ? '<em class="new">Nouveau</em>' : ''}</b><small>${mins} min de lecture · ${state}</small></span></button>
      <button class="more" data-more="${s.id}" aria-label="Options de ${esc(s.title)}">${svg('more')}</button>
      <i class="prog" style="width:${Math.round(clamp(s.pos, 0, 1) * 100)}%"></i>`;
    ul.appendChild(li);
  }
  scheduleUnlock();
}

/* ================= feuilles (panneaux du bas) ================= */
const SH = { cur: null, kind: '' };
function openSheet(title, kind, render) {
  const root = $('#sheetRoot'); root.innerHTML = '';
  const bd = el('div', 'backdrop'), sh = el('div', 'sheet');
  sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', title);
  sh.innerHTML = `<div class="grip"></div><div class="sh-head"><h3>${esc(title)}</h3><button class="icon" data-x aria-label="Fermer">${svg('close')}</button></div><div class="sh-body"></div>`;
  root.append(bd, sh);
  const body = $('.sh-body', sh);
  const api = { body, close: closeSheet, refresh() { const t = body.scrollTop; body.innerHTML = ''; render(body, api); body.scrollTop = t; } };
  bd.onclick = closeSheet; $('[data-x]', sh).onclick = closeSheet;
  SH.cur = api; SH.kind = kind; api.refresh();
  requestAnimationFrame(() => { bd.classList.add('on'); sh.classList.add('on'); });
  return api;
}
function closeSheet() {
  const root = $('#sheetRoot'), sh = $('.sheet', root), bd = $('.backdrop', root);
  if (!sh) return;
  sh.classList.remove('on'); bd.classList.remove('on'); SH.cur = null; SH.kind = '';
  setTimeout(() => { sh.remove(); bd.remove(); }, 230);
}
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

function sheetStyle() {
  openSheet('Personnaliser', 'style', (b, api) => {
    b.innerHTML = `
      <label class="fld"><span>Titre de l'accueil</span><input type="text" id="pt" maxlength="40" value="${esc(P.title)}"></label>
      <label class="fld"><span>Sous-titre</span><input type="text" id="ps" maxlength="60" value="${esc(P.sub)}"></label>
      <label class="fld"><span>Nom sur l'écran du code</span><input type="text" id="pl" maxlength="24" value="${esc(P.lockName || 'Verso')}"></label>
      <p class="note">Le nom sous l'icône est fixé à l'installation. Celui-ci apparaît sur l'écran du code et dans la liste des applis récentes.</p>
      <div class="fld"><span>Couleurs</span><div class="swatches">${Object.entries(PALETTES).map(([k, p]) =>
        `<button class="sw" data-pal="${k}" aria-pressed="${P.palette === k}"><i style="--a:${p.bg};--b:${p.accent}"></i>${p.name}</button>`).join('')}</div></div>
      <div class="fld"><span>Police des titres</span><div class="chips">${Object.keys(TITLE_FONTS).map(f =>
        `<button class="chip" data-tf="${f}" aria-pressed="${P.tf === f}" style="font-family:'${f}'">${esc((P.title || 'Aa').slice(0, 12))}</button>`).join('')}</div></div>
      <div class="fld"><span>Police du texte</span><div class="chips">${BODY_FONTS.map(f =>
        `<button class="chip" data-bf="${f}" aria-pressed="${P.bf === f}" style="font-family:'${f}'">${f.split(' ')[0]}</button>`).join('')}</div></div>
      <div class="fld"><span>Photo d'accueil</span><div class="row"><button class="btn ghost" id="hp">Choisir une photo</button>${P.hero ? '<button class="btn ghost" id="hr">Retirer</button>' : ''}</div></div>
      <div class="fld"><span>Code d'ouverture</span><div class="row"><button class="btn ghost" id="cc">Changer mon code</button></div></div>
      <div class="fld"><span>Verrouiller</span><div class="chips">${[['Dès la mise en veille', true], ['Après 1 minute', false]].map(([n, v]) => `<button class="chip" data-ln="${v}" aria-pressed="${!!P.lockNow === v}" style="font-family:var(--ui);font-size:15px">${n}</button>`).join('')}</div></div>
      <div class="fld" id="bioRow" hidden><span>Empreinte digitale</span><div class="row"><button class="btn ghost" id="bio"></button></div><p class="note" id="bioNote"></p></div>
      <label class="switch"><input type="checkbox" id="airy" ${P.airy ? 'checked' : ''}> Aérer les longs paragraphes à l'import</label>
      <p class="note"><b>Tout reste sur ce téléphone.</b> Les histoires, images et musiques sont stockées dans l'appli, sans serveur ni compte.</p>`;
    b.querySelector('#pt').oninput = e => { P.title = e.target.value; applyHome(); savePrefs(); };
    b.querySelector('#ps').oninput = e => { P.sub = e.target.value; applyHome(); savePrefs(); };
    b.querySelector('#pl').oninput = e => { P.lockName = e.target.value; applyLockName(); savePrefs(); };
    b.querySelectorAll('[data-pal]').forEach(x => x.onclick = () => { P.palette = x.dataset.pal; applyTheme(); savePrefs(); api.refresh(); relayoutSoon(); });
    b.querySelectorAll('[data-tf]').forEach(x => x.onclick = () => { P.tf = x.dataset.tf; applyTheme(); savePrefs(); api.refresh(); relayoutSoon(); });
    b.querySelectorAll('[data-bf]').forEach(x => x.onclick = () => { P.bf = x.dataset.bf; applyTheme(); savePrefs(); api.refresh(); relayoutSoon(); });
    b.querySelector('#cc').onclick = () => { closeSheet(); lockShow('change0', true); };
    b.querySelectorAll('[data-ln]').forEach(x => x.onclick = () => { P.lockNow = x.dataset.ln === 'true'; savePrefs(); api.refresh(); });
    bioSetup(b);
    b.querySelector('#airy').onchange = e => { P.airy = e.target.checked; savePrefs(); };
    b.querySelector('#hp').onclick = async () => {
      const [f] = await pick('image/*', false); if (!f) return;
      if (P.hero) await dropImages(P.hero);
      P.hero = 'accueil__photo.jpg'; await putImage(P.hero, await shrink(f, 1400)); savePrefs(); applyHome(); api.refresh();
    };
    const hr = b.querySelector('#hr');
    if (hr) hr.onclick = async () => { await dropImages(P.hero); P.hero = null; savePrefs(); applyHome(); api.refresh(); };
  });
}

function sheetMenu() {
  openSheet('Menu', 'menu', (b, api) => {
    const items = [
      ['plus', 'Ajouter des histoires', 'Word, texte, images, musiques ou un zip', sheetAdd],
      ['music', 'Musique d’ambiance', M.playing ? 'En lecture' : 'À l’arrêt', sheetMusic],
      ['spark', 'Personnaliser', 'Titre, couleurs, photo, lecture, code', sheetStyle]
    ];
    b.innerHTML = '<div class="menu">' + items.map((it, i) =>
      `<button data-i="${i}"><span class="mi">${svg(it[0], 20)}</span><span><b>${it[1]}</b><small>${it[2]}</small></span></button>`).join('') + '</div>';
    b.querySelectorAll('[data-i]').forEach(x => x.onclick = () => items[+x.dataset.i][3]());
  });
}
function sheetAdd() {
  openSheet('Ajouter', 'add', (b, api) => {
    b.innerHTML = `
      <button class="btn" id="go">Choisir des fichiers</button>
      <ul class="help">
        <li><b>Histoires :</b> Word (.docx), texte (.txt), Markdown (.md) ou page web (.html).</li>
        <li><b>Couverture :</b> une image qui porte le même nom que l'histoire. <i>Ma lettre.docx</i> + <i>Ma lettre.jpg</i>.</li>
        <li><b>Musiques :</b> des .mp3 (ou .m4a, .ogg, .wav). Elles passent au hasard.</li>
        <li><b>Tout d'un coup :</b> un seul fichier .zip qui contient tout ça.</li>
        <li><b>Mise à jour :</b> réimporter un fichier du même nom remplace l'histoire et garde ta page de lecture.</li>
        <li><b>Ordre :</b> alphabétique. Numérote tes fichiers (01, 02…) pour choisir l'ordre.</li>
      </ul>
      <p class="note">Depuis le sélecteur de fichiers d'Android, tu peux ouvrir Google Drive ou tes téléchargements.</p>`;
    b.querySelector('#go').onclick = async () => { const f = await pick(ACCEPT_ALL); if (f.length) { closeSheet(); importFiles(f); } };
  });
}

/* ================= carnet de notes ================= */
const noteDate = ts => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
async function noteAdd(n) { n.id = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); n.ts = Date.now(); S.notes.push(n); await dbPut('notes', n); return n; }
async function noteDel(id) { S.notes = S.notes.filter(x => x.id !== id); await dbDel('notes', id); }
const storyName = id => { const s = id && S.stories.find(x => x.id === id); return s && !isLocked(s) ? s.title : ''; };
function sheetNotes(storyId) {
  openSheet('Carnet', 'notes', b => {
    const st = storyId && S.stories.find(x => x.id === storyId);
    b.innerHTML = `${st ? `<p class="note">À propos de « ${esc(st.title)} »</p>` : ''}
      <textarea id="nt" class="notebox" rows="4" maxlength="4000" placeholder="${st ? 'Un mot sur cette histoire…' : 'Écrire une note…'}"></textarea>
      <div class="row"><button class="btn" id="na">Ajouter au carnet</button></div>
      <ul class="notes" id="nl"></ul>`;
    const list = b.querySelector('#nl'), box = b.querySelector('#nt');
    const draw = () => {
      list.innerHTML = '';
      const all = [...S.notes].sort((a, c) => c.ts - a.ts);
      if (!all.length) { list.innerHTML = '<li class="empty-note">Rien d’écrit pour l’instant.</li>'; return; }
      for (const n of all) {
        const li = el('li'); let sure = false;
        const t = storyName(n.story);
        li.innerHTML = `<small>${noteDate(n.ts)}${t ? ` · ${esc(t)}` : ''}</small>
          ${n.q ? `<p class="nq">${esc(n.q)}</p>` : ''}${n.a ? `<p class="na">${esc(n.a)}</p>` : ''}
          ${n.text ? `<p class="nt">${esc(n.text)}</p>` : ''}
          <div class="nbtn">${n.text ? '<button class="link" data-ed>Modifier</button>' : ''}<button class="link" data-del>Supprimer</button></div>`;
        li.querySelector('[data-del]').onclick = async e => {
          if (!sure) { sure = true; e.target.textContent = 'Confirmer'; return; }
          await noteDel(n.id); draw(); syncAsk();
        };
        const ed = li.querySelector('[data-ed]');
        if (ed) ed.onclick = () => {
          const p = li.querySelector('.nt'); const ta = el('textarea', 'notebox'); ta.rows = 4; ta.maxLength = 4000; ta.value = n.text;
          const sv = el('button', 'btn ghost', 'Enregistrer'); p.replaceWith(ta); ed.replaceWith(sv); ta.focus();
          sv.onclick = async () => { const v = ta.value.trim(); if (!v) return; n.text = v; await dbPut('notes', n); draw(); };
        };
        list.appendChild(li);
      }
    };
    b.querySelector('#na').onclick = async () => {
      const v = box.value.trim(); if (!v) { box.focus(); return; }
      await noteAdd({ text: v, story: st ? st.id : null }); box.value = ''; draw(); toast('Ajouté au carnet.', 1800);
    };
    draw();
  });
}

function sheetStory(id) {
  const s = S.stories.find(x => x.id === id); if (!s) return;
  if (isLocked(s)) {
    openSheet(s === S.stories.filter(isLocked).sort((a, b) => a.unlock - b.unlock)[0] ? s.title : 'Histoire cachée', 'story', b => {
      let sure = false;
      b.innerHTML = `<p class="note">Cette histoire se dévoile ${fmtWhen(s.unlock)}. Elle reste fermée jusque-là.</p><div class="row"><button class="btn danger" id="dl">Supprimer</button></div>`;
      b.querySelector('#dl').onclick = async e => {
        if (!sure) { sure = true; e.target.textContent = 'Confirmer la suppression'; return; }
        await dropImages(s.id + '__'); S.stories = S.stories.filter(x => x.id !== s.id); await dbDel('stories', s.id); renderHome(); closeSheet(); toast('Histoire supprimée.');
      };
    });
    return;
  }
  openSheet('Cette histoire', 'story', (b, api) => {
    let sure = false;
    b.innerHTML = `
      <label class="fld"><span>Titre</span><input type="text" id="rt" maxlength="80" value="${esc(s.title)}"></label>
      <div class="fld"><span>Couverture</span><div class="row"><button class="btn ghost" id="cv">${svg('image', 18)}&nbsp;Choisir une image</button>${s.cover ? '<button class="btn ghost" id="cr">Retirer</button>' : ''}</div></div>
      <div class="row"><button class="btn ghost" id="rs">Reprendre au début</button><button class="btn danger" id="dl">Supprimer</button></div>`;
    b.querySelector('#rt').onchange = async e => { s.title = e.target.value.trim() || s.title; await dbPut('stories', s); renderHome(); };
    b.querySelector('#cv').onclick = async () => {
      const [f] = await pick('image/*', false); if (!f) return;
      await dropImages(s.id + '__cover'); const cid = `${s.id}__cover.jpg`;
      await putImage(cid, await shrink(f)); s.cover = cid; await dbPut('stories', s); renderHome(); api.refresh();
    };
    const cr = b.querySelector('#cr');
    if (cr) cr.onclick = async () => { await dropImages(s.id + '__cover'); s.cover = null; await dbPut('stories', s); renderHome(); api.refresh(); };
    b.querySelector('#rs').onclick = async () => { s.pos = 0; await dbPut('stories', s); renderHome(); closeSheet(); };
    b.querySelector('#dl').onclick = async e => {
      if (!sure) { sure = true; e.target.textContent = 'Confirmer la suppression'; return; }
      await dropImages(s.id + '__'); S.stories = S.stories.filter(x => x.id !== s.id); await dbDel('stories', s.id); renderHome(); closeSheet(); toast('Histoire supprimée.');
    };
  });
}

/* ================= musique ================= */
const M = { a: new Audio(), cur: null, url: null, playing: false, gen: null, scope: null };
M.a.preload = 'auto';
function musicVol() {
  M.a.volume = P.vol;
  if (M.gen) M.gen.master.gain.setTargetAtTime(P.vol * .55, M.gen.ac.currentTime, .1);
}
function setPlaying(v) {
  M.playing = v;
  $('#btnMenu').classList.toggle('playing', v); $('#rPlay').classList.toggle('on', v);
  $('#rPlay').innerHTML = svg(v ? 'pause' : 'play');
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = v ? 'playing' : 'paused';
  if (SH.kind === 'music' && SH.cur) SH.cur.refresh();
}
function mediaMeta() {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: M.cur ? M.cur.name : 'Ambiance', artist: P.title || 'Mes lectures' });
    navigator.mediaSession.setActionHandler('play', () => musicToggle());
    navigator.mediaSession.setActionHandler('pause', () => musicToggle());
    navigator.mediaSession.setActionHandler('nexttrack', () => musicNext());
  } catch { /* non pris en charge */ }
}
/* Un morceau dont le nom commence par un numéro est réservé à l'histoire du même numéro. Les autres forment la réserve générale. */
const trackNum = t => numOf(t.name);
function pool() {
  const all = S.tracks; if (!all.length) return [];
  if (M.scope) { const own = all.filter(t => trackNum(t) === M.scope); if (own.length) return own; }
  const gen = all.filter(t => !trackNum(t));
  return gen.length ? gen : all;
}
function pickTrack() {
  const t = pool(); if (t.length === 1) return t[0];
  let c; do { c = t[Math.floor(Math.random() * t.length)]; } while (M.cur && c.id === M.cur.id);
  return c;
}
async function playTrack(t, fade) {
  if (M.url) URL.revokeObjectURL(M.url);
  M.cur = t; M.url = URL.createObjectURL(t.blob); M.a.src = M.url; mediaMeta();
  M.a.volume = fade ? 0 : P.vol;
  try {
    await M.a.play(); setPlaying(true);
    if (fade) rampVol(P.vol, 700);
  } catch { M.a.volume = P.vol; setPlaying(false); toast('Touche le bouton musique pour lancer le son.'); }
}
let rampT = 0;
function rampVol(to, ms, done) {
  clearInterval(rampT);
  const from = M.a.volume, t0 = performance.now();
  rampT = setInterval(() => {
    const k = clamp((performance.now() - t0) / ms, 0, 1);
    M.a.volume = clamp(from + (to - from) * k, 0, 1);
    if (k >= 1) { clearInterval(rampT); done && done(); }
  }, 40);
}
async function musicNext() {
  stopGen(); clearInterval(rampT);
  if (!S.tracks.length) { startGen(); return; }
  await playTrack(pickTrack(), false);
}
/* à l'ouverture ou à la fermeture d'une histoire : si la musique joue et que le morceau en cours n'appartient plus à la bonne réserve, fondu vers un morceau qui convient. */
function syncScope() {
  if (!M.playing || !M.cur || M.cur.id === 'gen' || !S.tracks.length) return;
  if (pool().some(t => t.id === M.cur.id)) return;
  const next = pickTrack();
  rampVol(0, 450, () => playTrack(next, true));
}
/* à l'ouverture d'une histoire : la musique démarre, ou change de morceau si elle jouait déjà. Un arrêt volontaire est respecté. */
function storyMusic() {
  if (P.musicOff) return;
  if (!S.tracks.length) { if (!M.playing) startGen(); return; }
  stopGen(); clearInterval(rampT);
  const next = pickTrack();
  if (M.playing && M.cur && M.cur.id !== 'gen') rampVol(0, 450, () => playTrack(next, true));
  else playTrack(next, true);
}
function musicToggle() {
  P.musicOff = !!M.playing; savePrefs();
  if (M.playing) { M.a.pause(); stopGen(); setPlaying(false); return; }
  if (S.tracks.length) { if (M.cur && M.a.src) M.a.play().then(() => setPlaying(true)).catch(() => musicNext()); else musicNext(); }
  else startGen();
}
M.a.addEventListener('ended', musicNext);
M.a.addEventListener('error', () => { if (M.playing) { toast('Ce morceau n’a pas pu être lu, je passe au suivant.'); setTimeout(musicNext, 400); } });

/* Ambiance intégrée : quelques accords doux générés, pour avoir du son avant d'ajouter ses propres morceaux. */
function startGen() {
  if (M.gen) return;
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const master = ac.createGain(); master.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
    const dl = ac.createDelay(1.5); dl.delayTime.value = .62;
    const fb = ac.createGain(); fb.gain.value = .42; const wet = ac.createGain(); wet.gain.value = .5;
    lp.connect(master); lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master); master.connect(ac.destination);
    const chords = [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 66], [52, 55, 59, 64]];
    let i = Math.floor(Math.random() * chords.length);
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const play = () => {
      const t = ac.currentTime;
      chords[i % chords.length].forEach((m, k) => [-4, 4].forEach(det => {
        const o = ac.createOscillator(); o.type = k % 2 ? 'sine' : 'triangle';
        o.frequency.value = hz(k === 0 ? m - 12 : m); o.detune.value = det;
        const g = ac.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + 3); g.gain.linearRampToValueAtTime(.06, t + 6); g.gain.linearRampToValueAtTime(0, t + 10);
        o.connect(g); g.connect(lp); o.start(t); o.stop(t + 10.2);
      }));
      i++;
    };
    play(); const timer = setInterval(play, 7000);
    M.gen = { ac, master, timer }; ac.resume();
    master.gain.setTargetAtTime(P.vol * .55, ac.currentTime, 1.5);
    M.cur = { id: 'gen', name: 'Nuit douce (intégrée)' }; mediaMeta(); setPlaying(true);
  } catch { toast('Le son n’est pas disponible ici.'); }
}
function stopGen() {
  if (!M.gen) return;
  const g = M.gen; M.gen = null; clearInterval(g.timer);
  g.master.gain.setTargetAtTime(0, g.ac.currentTime, .3);
  setTimeout(() => g.ac.close().catch(() => { }), 1500);
  if (M.cur && M.cur.id === 'gen') M.cur = null;
}

function sheetMusic() {
  openSheet('Ambiance', 'music', (b, api) => {
    const name = M.cur ? M.cur.name : (S.tracks.length ? 'Aucun morceau lancé' : 'Nuit douce (intégrée)');
    b.innerHTML = `
      <div class="player"><button class="big" id="pp" aria-label="${M.playing ? 'Pause' : 'Lecture'}">${svg(M.playing ? 'pause' : 'play', 28)}</button>
        <div class="np"><b>${esc(name)}</b><small>${S.tracks.length ? `${S.tracks.length} morceau${S.tracks.length > 1 ? 'x' : ''}, ordre aléatoire` : 'Ambiance intégrée, en attendant tes morceaux'}</small></div>
        <button class="icon gold" id="nx" aria-label="Morceau suivant">${svg('skip', 26)}</button></div>
      <label class="fld"><span>Volume</span><input type="range" id="vol" min="0" max="1" step="0.01" value="${P.vol}"></label>
      ${S.tracks.length ? `<ul class="tracks">${S.tracks.map(t => `<li><span>${esc(t.name)}${trackNum(t) ? ` <small class="tag">histoire ${trackNum(t)}</small>` : ''}</span><button class="icon" data-del="${esc(t.id)}" aria-label="Retirer ${esc(t.name)}">${svg('trash', 20)}</button></li>`).join('')}</ul>` : ''}
      <button class="btn ghost" id="am">Ajouter des musiques</button>
      <p class="note">Des fichiers .mp3 libres de droits suffisent. Ils se lancent au hasard et s'enchaînent tout seuls pendant que tu lis. Un morceau dont le nom commence par un numéro (« 03 - Piano doux ») ne joue que dans l'histoire du même numéro. Les autres jouent partout.</p>`;
    b.querySelector('#pp').onclick = musicToggle;
    b.querySelector('#nx').onclick = musicNext;
    b.querySelector('#vol').oninput = e => { P.vol = +e.target.value; musicVol(); savePrefs(); };
    b.querySelector('#am').onclick = async () => { const f = await pick('audio/*,.mp3,.m4a,.ogg,.wav,.aac,.opus,.flac,.zip'); if (f.length) importFiles(f); };
    b.querySelectorAll('[data-del]').forEach(x => x.onclick = async () => {
      const id = x.dataset.del; S.tracks = S.tracks.filter(t => t.id !== id); await dbDel('music', id);
      if (M.cur && M.cur.id === id) { M.a.pause(); M.cur = null; setPlaying(false); }
      api.refresh();
    });
  });
}

/* ================= lecteur page par page ================= */
const R = { story: null, page: 0, pages: 1, W: 0, H: 0, keep: 0, lockUntil: 0, busy: false, again: false };
const bookMode = () => P.fx === 'book';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Numéro de l'histoire : les chiffres au début du nom de fichier (« 01 - Sous la pluie » donne 1). */
const numOf = key => { const m = /^\s*0*(\d+)/.exec(key || ''); return m ? m[1] : null; };
const sq = t => t.toLowerCase().replace(/[\s_\-.]+/g, '');
/* « plage.jpg » dans l'histoire 01 retrouve d'abord « plage.jpg », puis « 01-plage.jpg », « 1 - plage.jpg », « 01_plage.jpg »… */
function resolveImg(ref, story) {
  if (!ref) return null;
  if (S.images.has(ref)) return ref;
  const n = numOf(story && story.key); if (!n) return null;
  const rb = ref.replace(/\.[a-z0-9]{2,5}$/i, ''), re = (/\.([a-z0-9]{2,5})$/i.exec(ref) || [])[1];
  for (const k of S.images.keys()) {
    const m = /^0*(\d+)[\s_\-.]*(.*?)(?:\.([a-z0-9]{2,5}))?$/i.exec(k);
    if (m && m[1] === n && sq(m[2]) === sq(rb) && (!re || re === m[3])) return k;
  }
  return null;
}
const VOICE_RE = /^((?:<(?:em|strong|i|b)>)*)\[([^\]<>\n:/]{1,28})\]((?:<\/(?:em|strong|i|b)>)*)(?:&nbsp;|\s)*(?::\s*)?/;
/* [murmure]…[/murmure] : passage flouté, qu'on touche pour le lire */
/* [question: texte | choix 1 | choix 2] : une question à la fin d'une histoire, on touche une réponse */
const plainOf = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\u00a0/g, ' ').trim(); };
const ASK_RE = /^\[\s*question\s*:\s*([\s\S]+?)\s*\]$/i;
function askHTML(txt, s) {
  const parts = txt.split('|').map(x => x.trim()).filter(Boolean); const q = parts.shift(); if (!q) return '';
  const done = S.notes.find(n => n.story === s.id && n.q === q && n.a);
  return `<div class="ask" data-q="${esc(q)}"><p class="ask-q">${esc(q)}</p><div class="ask-ch">${
    parts.slice(0, 6).map(a => `<button class="chip${done && done.a === a ? ' on' : ''}" data-a="${esc(a)}">${esc(a)}</button>`).join('')
  }<button class="chip pen" data-write>${svg('note', 15)}<span>Écrire un mot</span></button></div></div>`;
}
async function chipTap(k) {
  const box = k.closest('.ask'), s = R.story; if (!s) return;
  if (k.hasAttribute('data-write')) { sheetNotes(s.id); return; }
  const q = box.dataset.q, a = k.dataset.a, old = S.notes.find(n => n.story === s.id && n.q === q && n.a);
  if (old) await noteDel(old.id);
  if (!old || old.a !== a) { await noteAdd({ story: s.id, q, a }); toast('Noté dans le carnet.', 1800); }
  syncAsk();
}
function syncAsk() {
  const s = R.story; if (!s) return;
  for (const box of document.querySelectorAll('#flow .ask')) {
    const done = S.notes.find(n => n.story === s.id && n.q === box.dataset.q && n.a);
    for (const c of box.querySelectorAll('.chip[data-a]')) c.classList.toggle('on', !!done && done.a === c.dataset.a);
  }
}
const whisper = x => x.replace(/\[murmure\]([\s\S]*?)\[\/murmure\]/gi, '<span class="whisper" role="button" tabindex="0" aria-label="Passage à révéler">$1</span>').replace(/\[\/?murmure\]/gi, '');
function flowHTML(s) {
  const cu = s.cover && urlOf(s.cover);
  let h = cu ? `<figure class="cover"><img src="${cu}" alt=""></figure>` : '';
  h += `<h1 class="title">${esc(s.title)}</h1><div class="orn">${ORN}</div>`;
  let first = true, voice = null;
  for (const b of s.blocks) {
    if (b.t === 'p') {
      /* [Prénom] en début de paragraphe : le prénom n'est affiché que quand la voix change */
      let x = b.x;
      const aq = ASK_RE.exec(plainOf(x));
      if (aq) { h += askHTML(aq[1], s); continue; }
      let m = x.match(VOICE_RE);
      if (m && m[2].trim().toLowerCase() === 'murmure') m = null;
      if (m) {
        x = x.slice(m[0].length);
        const who = m[2].trim();
        if (!x.replace(/<[^>]+>/g, '').trim()) { if (who.toLowerCase() !== voice) { h += `<div class="voice">${who}</div>`; voice = who.toLowerCase(); } continue; }
        if (who.toLowerCase() !== voice) { h += `<div class="voice">${who}</div>`; voice = who.toLowerCase(); }
      }
      h += `<p${first ? ' class="lead"' : ''}>${whisper(x)}</p>`; first = false;
    }
    else if (b.t === 'h') h += `<h2>${b.x}</h2>`;
    else if (b.t === 'img') { const u = urlOf(resolveImg(b.id, s) || b.id); if (u) h += `<figure><img src="${u}" alt=""></figure>`; }
  }
  return h + `<div class="end">${ORN}<span>Fin</span></div>`;
}
async function openStory(id) {
  const s = S.stories.find(x => x.id === id); if (!s) return;
  if (isLocked(s)) { toast(`Cette histoire se dévoile ${fmtWhen(s.unlock)}.`, 4200); return; }
  if (s.fresh) { s.fresh = false; dbPut('stories', s); }
  R.story = s; R.keep = clamp(s.pos || 0, 0, 1);
  M.scope = numOf(s.key); storyMusic();
  $('#rTitle').textContent = s.title;
  $('#flow').innerHTML = flowHTML(s);
  $('#home').hidden = true; $('#reader').hidden = false;
  try { history.pushState({ r: 1 }, '', '#lecture'); } catch { /* aperçu intégré */ }
  await runLayout();
}
function closeReader() {
  if ($('#reader').hidden) return;
  endTurn(); $('#reader').hidden = true; $('#home').hidden = false; R.story = null; M.scope = null; syncScope(); renderHome();
}
function backFromReader() { if (history.state && history.state.r) history.back(); else closeReader(); }
addEventListener('popstate', closeReader);

/* Livre : le défilement natif sert seulement à positionner la page, le geste est géré à la main.
   Glissement : défilement natif avec accroche sur chaque page. */
function applyFx() {
  const sc = $('#scroller');
  if (bookMode()) { sc.style.overflowX = 'hidden'; sc.style.scrollSnapType = 'none'; sc.style.touchAction = 'none'; }
  else { sc.style.overflowX = ''; sc.style.scrollSnapType = ''; sc.style.touchAction = ''; }
}

async function layout() {
  const sc = $('#scroller'), fl = $('#flow');
  const W = sc.clientWidth, H = sc.clientHeight;
  if (!W || !H || !R.story) return;
  endTurn(); applyFx();
  const pad = Math.round(clamp(W * .075, 18, 34)), vpad = Math.round(clamp(H * .03, 14, 28));
  R.W = W; R.H = H;
  fl.style.cssText = `width:${W - 2 * pad}px;height:${H}px;margin-left:${pad}px;padding:${vpad}px 0;column-width:${W - 2 * pad}px;column-gap:${2 * pad}px;font-size:${P.size}px;line-height:${P.lh};--H:${H - 2 * vpad}px`;
  try { await Promise.race([document.fonts.load(`${P.size}px "${P.bf}"`), new Promise(r => setTimeout(r, 1200))]); } catch { /* polices indisponibles : repli sur Georgia */ }
  await Promise.all([...fl.querySelectorAll('img')].map(i => i.decode ? i.decode().catch(() => { }) : 0));
  void fl.offsetWidth;
  R.pages = Math.max(1, Math.round((fl.scrollWidth + 2 * pad) / W));
  sc.querySelectorAll('.snap').forEach(n => n.remove());
  for (let i = 0; i < R.pages; i++) { const m = el('i', 'snap'); m.style.left = i * W + 'px'; m.style.width = W + 'px'; sc.appendChild(m); }
  R.page = clamp(Math.round(R.keep * (R.pages - 1)), 0, R.pages - 1);
  R.lockUntil = performance.now() + 250;
  sc.scrollTo({ left: R.page * W, behavior: 'instant' });
  updatePager();
}
async function runLayout() {
  if (R.busy) { R.again = true; return; }
  R.busy = true;
  try { do { R.again = false; await layout(); } while (R.again); } finally { R.busy = false; }
}
let layoutRaf = 0;
function relayoutSoon() { if ($('#reader').hidden || layoutRaf) return; layoutRaf = requestAnimationFrame(() => { layoutRaf = 0; runLayout(); }); }

function updatePager() {
  $('#rPage').textContent = `${R.page + 1} / ${R.pages}`;
  $('#rBar').style.width = ((R.page + 1) / R.pages * 100) + '%';
  $('#rPrev').style.opacity = R.page === 0 ? .3 : 1; $('#rForw').style.opacity = R.page >= R.pages - 1 ? .3 : 1;
}
let posT;
function queueSavePos() {
  clearTimeout(posT);
  posT = setTimeout(() => { if (R.story) { R.story.pos = R.keep; dbPut('stories', R.story); } }, 400);
}

/* ---------- effet « livre » : une page qui se tourne autour de la reliure ---------- */
const T = { on: false, busy: false, dir: 0, prog: 0, leaf: null, under: null, raf: 0 };
const TILT = -1; /* sens de rotation : la page se soulève vers le lecteur puis part vers la gauche */
function makePage(i) {
  const pg = el('div', 'pg'), inner = el('div', 'pgin'), c = $('#flow').cloneNode(true);
  c.removeAttribute('id'); inner.appendChild(c);
  inner.style.transform = `translateX(${-i * R.W}px)`;
  pg.append(inner, el('i', 'sh'));
  return pg;
}
function startTurn(dir) {
  if (T.on || !R.story) return false;
  const target = R.page + dir;
  if (target < 0 || target > R.pages - 1) return false;
  const ov = $('#turn'); ov.innerHTML = ''; ov.hidden = false;
  T.dir = dir; T.on = true;
  if (dir > 0) { T.under = makePage(target); T.leaf = makePage(R.page); }
  else { T.under = makePage(R.page); T.leaf = makePage(target); }
  T.leaf.classList.add('leaf'); ov.append(T.under, T.leaf);
  setProg(0);
  return true;
}
function setProg(p) {
  T.prog = p;
  const a = T.dir > 0 ? p : 1 - p;               /* a : 0 = page à plat, 1 = page tournée */
  T.leaf.style.transform = `rotateY(${TILT * a * 95}deg)`;
  T.leaf.lastChild.style.opacity = a * .5;
  T.under.lastChild.style.opacity = (1 - a) * .42;
}
function endTurn() {
  cancelAnimationFrame(T.raf);
  T.on = false; T.busy = false; T.leaf = T.under = null;
  const ov = $('#turn'); ov.hidden = true; ov.innerHTML = '';
}
function commitTurn() {
  const d = T.dir, sc = $('#scroller');
  R.page = clamp(R.page + d, 0, R.pages - 1);
  R.keep = R.pages > 1 ? R.page / (R.pages - 1) : 0;
  R.lockUntil = performance.now() + 200;
  sc.scrollTo({ left: R.page * R.W, behavior: 'instant' });  /* d'abord la vraie page, ensuite on retire le calque */
  endTurn(); updatePager(); queueSavePos();
}
function animateTurn(to, ms) {
  T.busy = true;
  const from = T.prog, t0 = performance.now();
  const finish = () => { T.busy = false; if (to === 1) commitTurn(); else endTurn(); };
  if (!ms || calm()) { setProg(to); finish(); return; }
  const tick = now => {
    const k = clamp((now - t0) / ms, 0, 1), e = 1 - Math.pow(1 - k, 3);
    setProg(from + (to - from) * e);
    if (k < 1) T.raf = requestAnimationFrame(tick); else finish();
  };
  T.raf = requestAnimationFrame(tick);
}
/* tourne d'une page : boutons, bords de l'écran, clavier */
function turn(d) {
  if (T.busy || T.on) return;
  if (bookMode()) { if (startTurn(d)) animateTurn(1, 380); return; }
  const p = clamp(R.page + d, 0, R.pages - 1);
  $('#scroller').scrollTo({ left: p * R.W, behavior: 'smooth' });
}

(function wireReader() {
  const sc = $('#scroller'); let raf = 0, pin = null, g = null, pointers = 0;

  /* mode « glissement » : on suit le défilement natif */
  sc.addEventListener('scroll', () => {
    if (raf || bookMode()) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (performance.now() < R.lockUntil || !R.W) return;
      const p = clamp(Math.round(sc.scrollLeft / R.W), 0, R.pages - 1);
      if (p === R.page) return;
      R.page = p; R.keep = R.pages > 1 ? p / (R.pages - 1) : 0; updatePager(); queueSavePos();
    });
  }, { passive: true });
  sc.addEventListener('click', e => {
    const w = e.target.closest('.whisper'); if (w) { w.classList.toggle('on'); return; }
    const ck = e.target.closest('.chip'); if (ck) { chipTap(ck); return; }
    if (bookMode()) return;
    const x = e.clientX - sc.getBoundingClientRect().left;
    if (x < R.W * .22) turn(-1); else if (x > R.W * .78) turn(1);
  });

  /* mode « livre » : le doigt tire la page */
  sc.addEventListener('pointerdown', e => {
    pointers++;
    if (!bookMode()) return;
    if (pointers > 1) { if (T.on && !T.busy) endTurn(); g = null; return; }
    if (T.busy) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), started: false, edge: false, vx: 0, lx: e.clientX, lt: performance.now() };
  });
  sc.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id || pin) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y, now = performance.now();
    if (now > g.lt) { g.vx = .6 * g.vx + .4 * (e.clientX - g.lx) / (now - g.lt); g.lx = e.clientX; g.lt = now; }
    if (!g.started) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      g.dir = dx < 0 ? 1 : -1; g.started = true;
      if (!startTurn(g.dir)) g.edge = true;              /* début ou fin du livre : rien à tourner */
      try { sc.setPointerCapture(e.pointerId); } catch { /* ignoré */ }
    }
    if (g.edge || !T.on || T.busy) return;
    setProg(clamp((g.dir > 0 ? -dx : dx) / (R.W * .85), 0, 1));
  });
  const release = (e, cancelled) => {
    pointers = Math.max(0, pointers - 1);
    if (!g || e.pointerId !== g.id) return;
    const gg = g; g = null;
    if (!gg.started) {                                    /* simple toucher : bords = page suivante / précédente */
      if (!cancelled && bookMode() && !(e.target.closest && e.target.closest('.whisper,.ask')) && performance.now() - gg.t < 500 && Math.abs(e.clientX - gg.x) < 10 && Math.abs(e.clientY - gg.y) < 10) {
        const x = e.clientX - sc.getBoundingClientRect().left;
        if (x < R.W * .22) turn(-1); else if (x > R.W * .78) turn(1);
      }
      return;
    }
    if (gg.edge || !T.on) return;
    const toward = gg.dir > 0 ? -gg.vx : gg.vx;           /* vitesse dans le sens de la tourne */
    const go = !cancelled && (T.prog > .35 || toward > .5);
    animateTurn(go ? 1 : 0, go ? Math.max(120, 300 * (1 - T.prog)) : 220);
  };
  sc.addEventListener('pointerup', e => release(e, false));
  sc.addEventListener('pointercancel', e => release(e, true));

  /* pincer pour changer la taille du texte */
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  sc.addEventListener('touchstart', e => {
    if (e.touches.length === 2) { e.preventDefault(); pin = { d: dist(e.touches), s: P.size }; if (T.on && !T.busy) endTurn(); g = null; }
  }, { passive: false });
  sc.addEventListener('touchmove', e => {
    if (!pin || e.touches.length !== 2) return;
    e.preventDefault();
    const n = Math.round(clamp(pin.s * dist(e.touches) / pin.d, 15, 38));
    if (n !== P.size) { P.size = n; relayoutSoon(); }
  }, { passive: false });
  sc.addEventListener('touchend', e => { if (pin && e.touches.length < 2) { pin = null; savePrefs(); } });

  new ResizeObserver(() => relayoutSoon()).observe(sc);
  if (document.fonts) document.fonts.addEventListener('loadingdone', () => relayoutSoon());
  addEventListener('keydown', e => {
    if ($('#reader').hidden || SH.cur || !LK.doc || LK.locked) return;
    if (e.key === 'ArrowRight') turn(1); else if (e.key === 'ArrowLeft') turn(-1); else if (e.key === 'Escape') backFromReader();
  });
})();

function sheetText() {
  openSheet('Texte', 'text', (b, api) => {
    b.innerHTML = `
      <div class="fld"><span>Taille du texte</span><div class="sizeRow"><button id="sm" aria-label="Plus petit" style="font-size:15px">A</button><input type="range" id="sz" min="15" max="38" step="1" value="${P.size}"><button id="sp" aria-label="Plus grand" style="font-size:26px">A</button></div></div>
      <div class="fld"><span>Police</span><div class="chips">${BODY_FONTS.map(f => `<button class="chip" data-bf="${f}" aria-pressed="${P.bf === f}" style="font-family:'${f}'">${f.split(' ')[0]}</button>`).join('')}</div></div>
      <div class="fld"><span>Interligne</span><div class="chips">${[['Serré', 1.4], ['Normal', 1.55], ['Aéré', 1.75]].map(([n, v]) => `<button class="chip" data-lh="${v}" aria-pressed="${P.lh === v}" style="font-family:var(--ui);font-size:15px">${n}</button>`).join('')}</div></div>
      <div class="fld"><span>Tourner les pages</span><div class="chips">${[['Livre', 'book'], ['Glissement', 'slide']].map(([n, v]) => `<button class="chip" data-fx="${v}" aria-pressed="${P.fx === v}" style="font-family:var(--ui);font-size:15px">${n}</button>`).join('')}</div></div>
      <p class="note">Astuce : pince le texte avec deux doigts pour l'agrandir ou le réduire.</p>`;
    const setSize = n => { P.size = clamp(n, 15, 38); savePrefs(); relayoutSoon(); b.querySelector('#sz').value = P.size; };
    b.querySelector('#sz').oninput = e => setSize(+e.target.value);
    b.querySelector('#sm').onclick = () => setSize(P.size - 1); b.querySelector('#sp').onclick = () => setSize(P.size + 1);
    b.querySelectorAll('[data-bf]').forEach(x => x.onclick = () => { P.bf = x.dataset.bf; applyTheme(); savePrefs(); api.refresh(); relayoutSoon(); });
    b.querySelectorAll('[data-lh]').forEach(x => x.onclick = () => { P.lh = +x.dataset.lh; savePrefs(); api.refresh(); relayoutSoon(); });
    b.querySelectorAll('[data-fx]').forEach(x => x.onclick = () => { P.fx = x.dataset.fx; savePrefs(); applyFx(); api.refresh(); });
  });
}

/* ================= aperçu (contenu de démonstration facultatif) ================= */
function loadDemo() {
  return new Promise(r => {
    const sc = document.createElement('script'); sc.src = 'demo.js';
    sc.onload = () => r(typeof demoRun === 'function'); sc.onerror = () => r(false);
    document.head.appendChild(sc);
  });
}

/* ================= code d'ouverture ================= */
/* Code à 6 chiffres, demandé à chaque ouverture et après 1 minute en arrière-plan.
   Seule une empreinte salée du code est stockée (PBKDF2), jamais le code lui-même.
   C'est une barrière contre quelqu'un qui emprunte le téléphone, pas un chiffrement des histoires. */
const LK = { doc: null, state: { id: 'lockstate', fails: 0, until: 0 }, mode: '', buf: '', first: '', busy: false, locked: true, picking: false, hiddenAt: 0, armed: 0, timer: 0, bio: null, bioBusy: false };
const lockDelay = () => (P.lockNow ? 0 : 60000);
const BIO_OK = !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
const MSG = {
  setup1: ['Premier code', 'Choisis ton code à 6 chiffres'],
  setup2: ['Premier code', 'Saisis-le encore pour confirmer'],
  verify: ['Verrouillé', 'Entre ton code'],
  change0: ['Changer le code', 'Entre ton code actuel'],
  change1: ['Changer le code', 'Choisis ton nouveau code'],
  change2: ['Changer le code', 'Confirme le nouveau code']
};
const hex = u => [...new Uint8Array(u)].map(b => b.toString(16).padStart(2, '0')).join('');
async function derive(pin, saltHex, iter) {
  const salt = Uint8Array.from(saltHex.match(/../g).map(h => parseInt(h, 16)));
  try {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
  } catch { /* contexte non sécurisé : repli simple */
    let h = 5381; const s = saltHex + pin;
    for (let n = 0; n < 5000; n++) for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return 'x' + h.toString(16);
  }
}
async function makeDoc(pin) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16))), iter = 150000;
  return { id: 'lock', salt, iter, hash: await derive(pin, salt, iter) };
}
const weak = pin => /^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin);

function buildPad() {
  const pad = $('#lkPad'); pad.innerHTML = '';
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']) {
    if (!k) { pad.appendChild(el('span')); continue; }
    const b = el('button', 'key' + (k === 'del' ? ' del' : ''), k === 'del' ? svg('del', 26) : k);
    b.setAttribute('aria-label', k === 'del' ? 'Effacer' : k);
    b.onclick = () => lockKey(k);
    pad.appendChild(b);
  }
}
function paintLock(msg, bad) {
  const [k, m] = MSG[LK.mode] || MSG.verify;
  $('#lkKick').textContent = k;
  $('#lkMsg').textContent = msg || m; $('#lkMsg').classList.toggle('bad', !!bad);
  [...$('#lkDots').children].forEach((d, i) => d.classList.toggle('on', i < LK.buf.length));
}
function lockShow(mode, cancelable) {
  LK.mode = mode; LK.buf = ''; LK.first = ''; LK.locked = true;
  $('#lock').hidden = false; $('#app').setAttribute('inert', '');
  applyLockName();
  $('#lkForgot').hidden = mode.startsWith('setup'); $('#lkCancel').hidden = !cancelable;
  $('#lkBio').hidden = !(LK.bio && mode === 'verify');
  paintLock(); waitIfNeeded();
  if (LK.bio && mode === 'verify' && document.hasFocus()) setTimeout(bioAsk, 350);
}
function unlock() {
  LK.locked = false; LK.buf = ''; LK.first = '';
  $('#lock').hidden = true; $('#app').removeAttribute('inert'); document.body.classList.remove('veil');
}
function engageLock() {
  if (!LK.doc || LK.locked) return;
  closeSheet(); closeReader();
  lockShow('verify');
}
function shake() { const d = $('#lkDots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); try { navigator.vibrate && navigator.vibrate(70); } catch { /* ignoré */ } }
function waitIfNeeded() {
  clearInterval(LK.timer);
  const left = () => Math.ceil((LK.state.until - Date.now()) / 1000);
  if (left() <= 0) return;
  const tick = () => { const s = left(); if (s <= 0) { clearInterval(LK.timer); paintLock(); } else paintLock(`Trop d'essais. Patiente ${s} s.`, true); };
  tick(); LK.timer = setInterval(tick, 500);
}
function lockFail(msg, count) {
  LK.buf = ''; shake();
  if (count) {
    LK.state.fails++;
    if (LK.state.fails % 5 === 0) LK.state.until = Date.now() + Math.min(600, 30 * 2 ** (LK.state.fails / 5 - 1)) * 1000;
    dbPut('settings', LK.state);
  }
  paintLock(msg, true); waitIfNeeded();
}
function lockKey(k) {
  if (LK.busy || Date.now() < LK.state.until) return;
  if (k === 'del') LK.buf = LK.buf.slice(0, -1); else if (LK.buf.length < 6) LK.buf += k;
  paintLock();
  if (LK.buf.length === 6) { LK.busy = true; setTimeout(lockSubmit, 120); }
}
async function lockSubmit() {
  const pin = LK.buf, m = LK.mode;
  try {
    if (m === 'setup1' || m === 'change1') {
      if (weak(pin)) { lockFail('Ce code est trop facile à deviner. Choisis-en un autre.', false); return; }
      LK.first = pin; LK.mode = m === 'setup1' ? 'setup2' : 'change2'; LK.buf = ''; paintLock();
    } else if (m === 'setup2' || m === 'change2') {
      if (pin !== LK.first) { LK.mode = m === 'setup2' ? 'setup1' : 'change1'; lockFail('Les deux codes sont différents. On recommence.', false); return; }
      LK.doc = await makeDoc(pin); await dbPut('settings', LK.doc);
      LK.state = { id: 'lockstate', fails: 0, until: 0 }; await dbPut('settings', LK.state);
      unlock(); if (m === 'change2') toast('Code modifié.');
    } else {
      const h = await derive(pin, LK.doc.salt, LK.doc.iter);
      if (h === LK.doc.hash) {
        LK.state.fails = 0; LK.state.until = 0; dbPut('settings', LK.state);
        if (m === 'change0') { LK.mode = 'change1'; LK.buf = ''; paintLock(); } else unlock();
      } else lockFail('Code incorrect.', true);
    }
  } finally { LK.busy = false; }
}

/* ---------- empreinte (WebAuthn, authentificateur de l'appareil) ----------
   Proposée seulement si le téléphone sait vérifier l'utilisateur (empreinte, visage, ou à défaut son verrouillage d'écran).
   Elle remplace la saisie du code, qui reste toujours disponible. Rien ne quitte le téléphone. */
const b64u = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function bioAvailable() {
  if (!BIO_OK) return false;
  try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}
async function bioEnable() {
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rp: { name: P.lockName || 'Verso' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'lecteur', displayName: 'Lecteur' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
    timeout: 60000
  } });
  LK.bio = { id: 'bio', cred: b64u(cred.rawId) }; await dbPut('settings', LK.bio);
}
async function bioDisable() { LK.bio = null; await dbDel('settings', 'bio'); }
async function bioAsk() {
  if (!LK.bio || !LK.locked || LK.mode !== 'verify' || LK.bioBusy) return;
  LK.bioBusy = true;
  try {
    await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), userVerification: 'required', timeout: 60000,
      allowCredentials: [{ type: 'public-key', id: unb64u(LK.bio.cred), transports: ['internal'] }]
    } });
    if (LK.locked && LK.mode === 'verify') { LK.state.fails = 0; LK.state.until = 0; dbPut('settings', LK.state); unlock(); }
  } catch { /* annulé ou refusé : le clavier reste là */ }
  finally { LK.bioBusy = false; }
}
async function bioSetup(b) {
  const row = b.querySelector('#bioRow'); if (!row || !(await bioAvailable())) return;
  row.hidden = false;
  const btn = b.querySelector('#bio'), note = b.querySelector('#bioNote');
  const paint = () => { btn.textContent = LK.bio ? 'Désactiver l’empreinte' : 'Activer l’empreinte'; note.textContent = LK.bio ? 'Au verrouillage, le téléphone propose l’empreinte. Le code reste disponible.' : 'Utilise l’empreinte ou le verrouillage d’écran du téléphone, à la place du code.'; };
  paint();
  btn.onclick = async () => {
    try { LK.bio ? await bioDisable() : await bioEnable(); toast(LK.bio ? 'Empreinte activée.' : 'Empreinte désactivée.'); }
    catch { toast('L’empreinte n’a pas pu être activée.'); }
    paint();
  };
}
$('#lkBio').onclick = () => bioAsk();
let forgotT;
$('#lkForgot').onclick = () => {
  const b = $('#lkForgot');
  if (!LK.armed) {
    LK.armed = 1; b.textContent = 'Touche encore : tout sera effacé'; $('#lkMsg').textContent = 'Il n’existe aucun moyen de retrouver un code oublié. Effacer vide l’appli, tu réimportes ensuite tes fichiers.';
    forgotT = setTimeout(() => { LK.armed = 0; b.textContent = 'Code oublié ?'; paintLock(); }, 6000); return;
  }
  clearTimeout(forgotT); wipeAll();
};
$('#lkCancel').onclick = () => { $('#lock').hidden = true; $('#app').removeAttribute('inert'); LK.locked = false; };
async function wipeAll() {
  for (const n of ['stories', 'images', 'music', 'settings', 'notes']) { if (db) { try { await req(store(n, 'readwrite').clear()); } catch { /* ignoré */ } } else mem[n].clear(); }
  location.reload();
}
addEventListener('keydown', e => {
  if ($('#lock').hidden) return;
  if (/^\d$/.test(e.key)) lockKey(e.key); else if (e.key === 'Backspace') lockKey('del');
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#home').hidden) renderHome(); });
/* au retour de l'arrière-plan : voile immédiat (capture d'écran des applis récentes), verrou après 1 minute */
document.addEventListener('visibilitychange', () => {
  if (!LK.doc) return;
  if (document.hidden) {
    LK.hiddenAt = Date.now();
    if (!LK.locked) { if (lockDelay() === 0 && !LK.picking) engageLock(); else document.body.classList.add('veil'); }
  }
  else {
    document.body.classList.remove('veil');
    if (!LK.locked && !LK.picking && Date.now() - LK.hiddenAt > lockDelay()) engageLock();
  }
});

/* ================= branchements et démarrage ================= */
$('#btnMenu').onclick = sheetMenu;
$('#emptyAdd').onclick = sheetAdd;
$('#rBack').onclick = backFromReader;
$('#rPlay').onclick = musicToggle;
$('#rNext').onclick = musicNext;
$('#rText').onclick = sheetText;
$('#rPrev').onclick = () => turn(-1);
$('#rForw').onclick = () => turn(1);
$('#list').addEventListener('click', e => {
  const o = e.target.closest('[data-open]'), m = e.target.closest('[data-more]'), l = e.target.closest('[data-locked]');
  if (o) openStory(o.dataset.open); else if (m) sheetStory(m.dataset.more);
  else if (l) { const st = S.stories.find(x => x.id === l.dataset.locked); if (st) toast(`Cette histoire se dévoile ${fmtWhen(st.unlock)}.`, 4200); }
});
$('#btnMenu').innerHTML = svg('more'); $('#btnNotes').innerHTML = svg('note'); $('#rNote').innerHTML = svg('note');
$('#btnNotes').onclick = () => sheetNotes(null);
$('#rNote').onclick = () => sheetNotes(R.story && R.story.id);
$('#heroOrn').innerHTML = ORN;
$('#rBack').innerHTML = svg('back'); $('#rNext').innerHTML = svg('skip');
$('#rPrev').innerHTML = `<span style="display:block;transform:scaleX(-1)">${svg('chev')}</span>`; $('#rForw').innerHTML = svg('chev');
setPlaying(false);

(async function boot() {
  try { db = await openDB(); } catch { db = null; }
  const [st, im, mu, se, nt] = await Promise.all(['stories', 'images', 'music', 'settings', 'notes'].map(dbAll));
  S.notes = nt; S.stories = st; S.images = new Map(im.map(x => [x.id, x.blob])); S.sig = new Map(im.filter(x => x.osz).map(x => [x.id, x.osz]));
  S.tracks = mu.sort((a, b) => natural(a.name, b.name));
  P = Object.assign({}, DEF, se.find(x => x.id === 'prefs') || {});
  delete P.id;
  LK.doc = se.find(x => x.id === 'lock') || null;
  LK.bio = se.find(x => x.id === 'bio') || null;
  LK.state = se.find(x => x.id === 'lockstate') || { id: 'lockstate', fails: 0, until: 0 };
  if (await loadDemo()) await demoRun();
  applyTheme(); applyHome(); renderHome(); musicVol(); buildPad(); lockShow(LK.doc ? 'verify' : 'setup1');
  if (!db) toast('Aperçu : dans cet affichage, les histoires ne sont pas conservées entre deux visites.', 6000);
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { /* ignoré */ }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
