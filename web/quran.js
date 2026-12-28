// قسم القرآن: نص المصحف والتفسير محملان من ملفات محلية (يعمل دون إنترنت)، والتلاوة بالبث من everyayah.com
const RECITERS = [
  ['Alafasy_128kbps', 'مشاري راشد العفاسي'], ['Abdul_Basit_Murattal_192kbps', 'عبد الباسط عبد الصمد (مرتل)'],
  ['Husary_128kbps', 'محمود خليل الحصري'], ['Minshawy_Murattal_128kbps', 'محمد صديق المنشاوي (مرتل)'],
  ['Mohammad_al_Tablaway_128kbps', 'محمد الطبلاوي'], ['Abdurrahmaan_As-Sudais_192kbps', 'عبد الرحمن السديس'],
  ['MaherAlMuaiqly128kbps', 'ماهر المعيقلي'], ['Hudhaify_128kbps', 'علي الحذيفي'],
];
const TAFSIRS = [
  ['', 'بدون تفسير'],
  ['ar.muyassar', 'التفسير الميسر (مجمع الملك فهد)'],
  ['ar.jalalayn', 'تفسير الجلالين'],
  ['ar.waseet', 'التفسير الوسيط (د. محمد سيد طنطاوي، شيخ الأزهر الأسبق)'],
];
// خطوط القارئ: الافتراضي هو خط التطبيق الحالي، وخط المصحف العثماني اختياري.
// خط مجمع الملك فهد (KFGQPC HAFS) مجاني ومسموح توزيعه غير معدّل — الترخيص في fonts/KFGQPC-LICENSE.txt
const FONTS = [
  ['', 'font.current'],
  ['uthmani', 'font.uthmani'],
];
const Q = { meta: [], cur: null, ayahs: [], tafsir: null, audio: new Audio(), idx: -1, all: false, queue: [], qi: 0, loadErr: null, font: '' };
const pad = (n, l = 3) => String(n).padStart(l, '0');
const qs = k => document.querySelector(k);
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const digits = x => String(x).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const QT = (k, v) => (window.NoorText ? NoorText.t(k, v) : k);
// ---- آخر موضع في القراءة: بنحفظ السورة والآية اللي وقف عندها ونعرضله يتابع
const readPos = () => { try { const p = JSON.parse(localStorage.getItem('noor.readPos') || 'null'); return p && p.surah >= 1 && p.surah <= 114 && p.ayah >= 0 ? p : null; } catch (_) { return null; } };
const saveReadPos = (surah, ayah) => { try { localStorage.setItem('noor.readPos', JSON.stringify({ surah, ayah, at: Date.now() })); } catch (_) {} };
let posTimer = null;
function trackReadPos() {
  if (!Q.cur || !Q.posReady) return;
  const els = document.querySelectorAll('#qAyahs .ay');
  if (!els.length) return;
  let seen = els.length - 1;
  for (const el of els) { const r = el.getBoundingClientRect(); if (r.bottom > 150) { seen = +el.id.slice(2); break; } }
  if (seen >= 0 && seen !== Q.pos) { Q.pos = seen; saveReadPos(Q.cur, seen); }
}
addEventListener('scroll', () => { if (posTimer) return; posTimer = setTimeout(() => { posTimer = null; trackReadPos(); }, 400); }, { passive: true });
function goToAyah(i) {
  const el = qs('#ay' + i); if (!el) return;
  el.scrollIntoView({ block: 'start', behavior: 'auto' });
  el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800);
}
// زر «متابعة من آخر موضع» فوق قائمة السور
function renderResumeList(hasFilter) {
  const box = qs('#qResumeList'); if (!box) return;
  const pos = hasFilter ? null : readPos();
  if (!pos) { box.hidden = true; box.innerHTML = ''; return; }
  const nm = (Q.meta[pos.surah - 1] || {}).name || pos.surah;
  box.innerHTML = `<button class="ghost" id="qResumeBtn">${QT('resume.list')} · ${nm} · ${AR(pos.ayah + 1)}</button>`;
  box.hidden = false;
}
async function shareAyah(i) {
  if (!window.NoorShare || !Q.cur || !Q.ayahs[i]) return;
  const meta = Q.meta[Q.cur - 1] || {};
  try {
    await NoorShare.ready();
    const card = NoorShare.ayahCard({
      text: Q.ayahs[i],
      ref: 'سورة ' + meta.name + ' · الآية ' + AR(i + 1),
      meta: 'نص المصحف: رواية حفص عن عاصم\nالمصدر: Tanzil Project (tanzil.net)',
    });
    const r = await NoorShare.shareOrDownload(card, 'noor-ayah-' + Q.cur + '-' + (i + 1) + '.png', QT('share.card.ayah'));
    if (r === 'downloaded' && window.noorToast) noorToast(QT('share.done'));
  } catch (e) { console.warn('share ayah', e); if (window.noorToast) noorToast(QT('share.fail'), true); }
}

async function qget(p) {
  const r = await fetch(p, { cache: 'no-cache' });
  if (!r.ok) throw new Error(p + ' → HTTP ' + r.status);
  return r.json();
}
// رسالة واضحة + زر إعادة المحاولة بدل الفشل الصامت
function showMsg(sel, text, retry) {
  const el = qs(sel); if (!el) return;
  el.innerHTML = '';
  el.append(document.createTextNode(text));
  if (retry) {
    const b = document.createElement('button'); b.className = 'ghost'; b.textContent = 'إعادة المحاولة';
    b.addEventListener('click', retry); el.append(b);
  }
  el.hidden = false;
}
function hideMsg(sel) { const el = qs(sel); if (el) { el.hidden = true; el.textContent = ''; } }

// فحص فهرس السور: ١١٤ سورة، كل واحدة برقمها وعدد آياتها. فهرس ناقص = مفيش قائمة، مش قائمة ناقصة.
function metaOk(meta) {
  return Array.isArray(meta) && meta.length === 114 &&
    meta.every((s, i) => s && s.n === i + 1 && Number.isInteger(s.count) && s.count > 0);
}
// فحص ملف السورة: العدد لازم يطابق الفهرس، وكل آية نص مش فاضي.
// لو الملف اتقطع أو اتزحلق بنوقف ونقول للمستخدم، مش نعرض نص غلط.
function ayahsOk(list, n, meta) {
  if (!Array.isArray(list) || !list.length) return false;
  const want = meta && meta[n - 1] && meta[n - 1].count;
  if (!Number.isInteger(want) || list.length !== want) return false;
  return list.every(t => typeof t === 'string' && t.trim() !== '');
}
async function initQuran() {
  try {
    Q.meta = await qget('data/surahs.json');
    if (!metaOk(Q.meta)) throw new Error('surahs.json: ' + (Array.isArray(Q.meta) ? Q.meta.length : typeof Q.meta) + ' entries');
  } catch (e) {
    console.warn('surahs.json', e);
    Q.meta = [];
    showMsg('#qMsg', 'فهرس السور مش مظبوط (لازم ١١٤ سورة بأعداد الآيات). مش هنعرض قائمة ناقصة؛ جرّب تاني، ولو المشكلة فضلت فالتطبيق محتاج يتثبت من جديد.', () => initQuran());
    return;
  }
  Q.reciter = localStorage.getItem('noor.reciter') || RECITERS[0][0];
  Q.font = localStorage.getItem('noor.font') || '';
  if (!FONTS.some(f => f[0] === Q.font)) Q.font = '';
  applyFont();
  Q.tafKey = localStorage.getItem('noor.tafsir') || 'ar.muyassar';
  qs('#reciterSel').innerHTML = RECITERS.map(r => `<option value="${r[0]}">${r[1]}</option>`).join(''); qs('#reciterSel').value = Q.reciter;
  qs('#tafsirSel').innerHTML = TAFSIRS.map(r => `<option value="${r[0]}">${r[1]}</option>`).join(''); qs('#tafsirSel').value = Q.tafKey;
  qs('#mushafSel').innerHTML = FONTS.map(f => `<option value="${f[0]}">${QT(f[1])}</option>`).join(''); qs('#mushafSel').value = Q.font;
  const ml = qs('#mushafLbl'); if (ml) ml.textContent = QT('font.label');
  renderSurahs('');
}
const normAr = x => x.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/^سوره\s*/, '');
function renderSurahs(f) {
  const t = f.trim(), nt = normAr(t), nt2 = nt.replace(/^ال/, ''), nd = digits(t);
  qs('#surahList').innerHTML = Q.meta.filter(s => {
    const nn = normAr(s.name);
    return !t || nn.includes(nt) || nn.replace(/^سوره\s*/, '').replace(/^ال/, '').includes(nt2) ||
      s.en.toLowerCase().includes(t.toLowerCase()) || String(s.n) === nd || AR(s.n) === t;
  }).map(s => `<li data-n="${s.n}"><span class="num">${AR(s.n)}</span><span class="nm">${s.name}</span><small>${s.type === 'Meccan' ? 'مكية' : 'مدنية'} · ${AR(s.count)} آية</small></li>`).join('');
  if (!qs('#surahList').innerHTML) showMsg('#qMsg', 'مفيش سورة بالاسم أو الرقم دا.');
  else if (!Q.loadErr) hideMsg('#qMsg');
  renderResumeList(!!t);
}
// رقم التحميل الحالي: لو المستخدم فتح سورة تانية وإحنا لسه بنحمل، التحميل القديم بيتلغى
let loadSeq = 0;
async function openSurah(n) {
  const m = Q.meta[n - 1]; if (!m) return;
  const seq = ++loadSeq;
  stopAudio(); Q.cur = n; Q.ayahs = []; Q.pos = -1; Q.posReady = false;
  showMsg('#qMsg', 'جارٍ تحميل السورة…');
  let ayahs;
  try {
    ayahs = await qget(`data/q/${n}.json`);
  } catch (e) {
    if (seq !== loadSeq) return;
    console.warn('openSurah', e);
    Q.loadErr = e;
    showMsg('#qMsg', `مش قادر أحمّل سورة ${m.name}. السورة بتتحمل أول مرة بس؛ لو النت واقف أو الملف مش موجود هتفضل مش متاحة. جرّب تاني.`, () => openSurah(n));
    return;
  }
  if (seq !== loadSeq) return; // اتفتحت سورة تانية وإحنا لسه بنحمل
  if (!ayahsOk(ayahs, n, Q.meta)) {
    console.warn('openSurah data', n, Array.isArray(ayahs) ? ayahs.length : typeof ayahs, 'expected', m.count);
    Q.loadErr = new Error('surah data mismatch');
    showMsg('#qMsg', `ملف سورة ${m.name} مش مطابق للفهرس: المفروض ${AR(m.count)} آية، واللي في الملف ${AR(Array.isArray(ayahs) ? ayahs.length : 0)}. مش هنعرض نص ناقص أو متغيّر؛ جرّب تاني، ولو المشكلة فضلت نزّل التطبيق من جديد.`, () => openSurah(n));
    return;
  }
  try {
    await loadTafsir(n, seq);
  } catch (e) {
    if (seq !== loadSeq) return;
    console.warn('openSurah tafsir', e);
    Q.loadErr = e;
    showMsg('#qMsg', `مش قادر أحمّل تفسير سورة ${m.name}. جرّب تاني أو اختار تفسير تاني من فوق.`, () => openSurah(n));
    return;
  }
  if (seq !== loadSeq) return;
  Q.ayahs = ayahs;
  Q.loadErr = null; hideMsg('#qMsg');
  qs('#qList').hidden = true; qs('#qReader').hidden = false; qs('#qTitle').textContent = m.name;
  const bism = (n !== 1 && n !== 9) ? '<div class="bism">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : '';
  qs('#qAyahs').innerHTML = bism + Q.ayahs.map((t, i) => `<div class="ay" id="ay${i}"><div class="at">${escHtml(t)} <span class="no">﴿${AR(i + 1)}﴾</span></div>
    <div class="ctl"><button data-play="${i}">▶ استماع</button><button data-tf="${i}">تفسير</button><button data-share="${i}">${QT('share.ayah')}</button></div><div class="tf" hidden></div></div>`).join('');
  qs('#tafsirSrc').textContent = tafsirSource();
  hideMsg('#qAudioMsg');
  applyFont();
  renderOfflineRow();
  // آخر موضع: لو كان وقف في نفس السورة نعرضله يتابع من الآية اللي وقف عندها
  const bar = qs('#qResume'), pos = readPos();
  if (bar) {
    if (pos && pos.surah === n && pos.ayah > 0 && pos.ayah < Q.ayahs.length) {
      qs('#qResumeTxt').textContent = QT('resume.saved', { surah: m.name, ayah: AR(pos.ayah + 1) });
      qs('#qResumeGo').textContent = QT('resume.jump');
      qs('#qResumeHide').textContent = QT('resume.hide');
      bar.dataset.ayah = String(pos.ayah); bar.hidden = false;
    } else { bar.hidden = true; bar.dataset.ayah = ''; }
  }
  setTimeout(() => { Q.posReady = true; }, 1200); // مانسجلش الموضع من مجرد فتح السورة
  if (window.noorRoute) noorRoute.surah(n);
  window.scrollTo(0, 0);
}
function tafsirSource() { const t = TAFSIRS.find(x => x[0] === Q.tafKey); return Q.tafKey ? 'التفسير المعروض: ' + t[1] + ' (النص من alquran.cloud وطابقنا الوسيط مع Quran.com)' : ''; }
// التفسير بيتحمّل لسورة محددة بنمررها، مش من Q.cur اللي بتتغير لو المستخدم فتح سورة تانية
async function loadTafsir(surah, seq) {
  const n = surah || Q.cur, key = Q.tafKey;
  const data = key ? await qget(`data/${key}/${n}.json`) : null;
  if (seq !== undefined && seq !== loadSeq) return null;
  if (key !== Q.tafKey) return null;
  Q.tafsir = data;
  return data;
}
function showTafsir(i) {
  const box = qs(`#ay${i} .tf`);
  if (!Q.tafsir) { box.textContent = 'اختر تفسيرًا من القائمة أعلاه.'; }
  else { let t = Q.tafsir[i] || '', pre = ''; if (!t.trim()) { let j = i; while (j > 0 && !(Q.tafsir[j] || '').trim()) j--; t = Q.tafsir[j] || ''; pre = 'تفسير مشترك مع الآيات السابقة (من الآية ' + AR(j + 1) + '):\n'; } box.textContent = pre + t; }
  box.hidden = !box.hidden;
}
const ayahUrl = i => `https://everyayah.com/data/${Q.reciter}/${pad(Q.cur)}${pad(i + 1)}.mp3`;
const basmalaUrl = () => `https://everyayah.com/data/${Q.reciter}/001001.mp3`;
// قائمة التشغيل: البسملة تُسمع قبل أي سورة غير الفاتحة والتوبة (الآية -2 علامة على البسملة، و-1 معناها مفيش آية شغالة)
function buildQueue(from, all) {
  const q = [];
  if (all && from === 0 && Q.cur !== 1 && Q.cur !== 9) q.push({ url: basmalaUrl(), ayah: -2 });
  if (all) { for (let k = from; k < Q.ayahs.length; k++) q.push({ url: ayahUrl(k), ayah: k }); }
  else q.push({ url: ayahUrl(from), ayah: from });
  return q;
}
function markPlaying(i) {
  document.querySelectorAll('.ay.playing').forEach(e => e.classList.remove('playing'));
  const bar = qs('#qNow');
  if (i === -1 || i === null || i === undefined) { if (bar) bar.hidden = true; return; }
  if (i === -2) { if (bar) { qs('#qNowTxt').textContent = QT('audio.basmala'); bar.hidden = false; } return; }
  const el = qs('#ay' + i); if (el) { el.classList.add('playing'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  if (bar) { qs('#qNowTxt').textContent = QT('audio.playing', { ayah: AR(i + 1) }); bar.hidden = false; }
}
async function playQueueItem() {
  const it = Q.queue[Q.qi]; if (!it) return stopAudio();
  Q.idx = it.ayah; markPlaying(it.ayah);
  const src = await audioSource(it);
  if (Q.queue[Q.qi] !== it) return; // القائمة اتغيرت وإحنا بنجيب الملف
  Q.audio.src = src.url;
  if (src.offline) showAudioTag();
  const p = Q.audio.play();
  if (p && p.catch) p.catch(err => { if (err && err.name === 'AbortError') return; audioFailed(err); });
}
function audioFailed(err) {
  console.warn('audio', err);
  stopAudio();
  const off = (typeof navigator !== 'undefined' && navigator.onLine === false);
  showMsg('#qAudioMsg', off ? QT('audio.offlineNeeded') : 'تعذر تشغيل التلاوة. التلاوة بتتبث من الإنترنت، فتأكد من الاتصال وحاول تاني.', () => { if (Q.queue.length) { Q.qi = 0; playQueueItem(); } });
}
function playAyah(i, all) {
  Q.all = !!all; Q.queue = buildQueue(i, Q.all); Q.qi = 0;
  hideMsg('#qAudioMsg');
  playQueueItem();
}
function stopAudio() { try { Q.audio.pause(); } catch (_) {} Q.idx = -1; Q.queue = []; Q.qi = 0; markPlaying(-1); releaseAudioUrl(); }
Q.audio.addEventListener('ended', () => {
  if (!Q.all) return stopAudio();
  Q.qi++;
  if (Q.qi < Q.queue.length) playQueueItem(); else stopAudio();
});
Q.audio.addEventListener('error', () => audioFailed(new Error('media error')));
document.addEventListener('click', e => {
  const li = e.target.closest('#surahList li'); if (li) return openSurah(+li.dataset.n);
  const p = e.target.closest('[data-play]'); if (p) return playAyah(+p.dataset.play, false);
  const t = e.target.closest('[data-tf]'); if (t) return showTafsir(+t.dataset.tf);
  const sh = e.target.closest('[data-share]'); if (sh) return shareAyah(+sh.dataset.share);
  if (e.target.id === 'qResumeGo') { const i = +qs('#qResume').dataset.ayah; if (Number.isInteger(i)) { goToAyah(i); Q.pos = i; saveReadPos(Q.cur, i); } qs('#qResume').hidden = true; return; }
  if (e.target.id === 'qResumeHide') { qs('#qResume').hidden = true; return; }
  if (e.target.id === 'qResumeBtn') { const pos = readPos(); if (pos) { qs('#qResumeList').hidden = true; openSurah(pos.surah).then(() => goToAyah(pos.ayah)); } return; }
  if (e.target.id === 'qBack') { stopAudio(); Q.cur = null; Q.posReady = false; qs('#qReader').hidden = true; qs('#qList').hidden = false; renderResumeList(false); if (window.noorRoute) noorRoute.surah(null); }
  if (e.target.id === 'qPlayAll') playAyah(0, true);
});
document.addEventListener('change', async e => {
  if (e.target.id === 'reciterSel') { Q.reciter = e.target.value; localStorage.setItem('noor.reciter', Q.reciter); }
  if (e.target.id === 'tafsirSel') { Q.tafKey = e.target.value; localStorage.setItem('noor.tafsir', Q.tafKey); const seq = loadSeq; try { await loadTafsir(Q.cur, seq); } catch (err) { showMsg('#qMsg', 'تعذر تحميل التفسير المختار.', () => loadTafsir(Q.cur)); return; } if (seq !== loadSeq) return; qs('#tafsirSrc').textContent = tafsirSource(); document.querySelectorAll('.tf').forEach(b => { b.hidden = true; }); }
});
document.addEventListener('input', e => { if (e.target.id === 'qSearch') renderSurahs(e.target.value); });
initQuran();

// تطبيق خط المصحف على نص الآيات بس (كلاس على #qAyahs)، فمفيش أي تغيير في باقي الواجهة
function applyFont() {
  const box = qs('#qAyahs');
  if (box) box.classList.toggle('uthmani', Q.font === 'uthmani');
  const mn = qs('#mushafNote');
  if (mn) { mn.hidden = Q.font !== 'uthmani'; mn.textContent = Q.font === 'uthmani' ? QT('font.note') : ''; }
}
document.addEventListener('change', e => {
  if (e.target.id !== 'mushafSel') return;
  Q.font = FONTS.some(f => f[0] === e.target.value) ? e.target.value : '';
  localStorage.setItem('noor.font', Q.font);
  applyFont();
});

/* ==================== تلاوة أوفلاين: تحميل صوت السورة على الجهاز ====================
   نفس مصدر الصوت اللي التطبيق بيستخدمه (everyayah.com) — مفيش أي مصدر جديد.
   الملفات بتتخزن في IndexedDB على الجهاز، والتشغيل بيقرأ من التخزين لو موجود،
   فالسورة المحمّلة بتشتغل بدون إنترنت. مفيش أي رفع ولا إرسال لأي سيرفر. */
const OFF_FILES = 'files', OFF_META = 'meta';
const AYAH_EST_BYTES = 120000; // تقدير تقريبي لملف آية بجودة 128kbps
let offDb = null, audioObjUrl = null;
function offOpen() {
  return new Promise((res, rej) => {
    if (offDb) return res(offDb);
    if (typeof indexedDB === 'undefined') return rej(new Error('indexedDB غير متاح'));
    const r = indexedDB.open('noor-audio', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains(OFF_FILES)) d.createObjectStore(OFF_FILES);
      if (!d.objectStoreNames.contains(OFF_META)) d.createObjectStore(OFF_META);
    };
    r.onsuccess = () => { offDb = r.result; res(offDb); };
    r.onerror = () => rej(r.error || new Error('indexedDB'));
  });
}
function offTx(store, mode, fn) {
  return offOpen().then(db => new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    let out;
    const req = fn(t.objectStore(store));
    if (req) req.onsuccess = () => { out = req.result; };
    t.oncomplete = () => res(out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
}
const offKey = (rec, n, a) => rec + '|' + n + '|' + a;
const offMetaKey = (rec, n) => rec + '|' + n;
const offMeta = (rec, n) => offTx(OFF_META, 'readonly', s => s.get(offMetaKey(rec, n))).catch(() => null);
const offGetFile = key => offTx(OFF_FILES, 'readonly', s => s.get(key)).catch(() => null);
const offPutFile = (key, buf) => offTx(OFF_FILES, 'readwrite', s => s.put(buf, key));
const offDelFile = key => offTx(OFF_FILES, 'readwrite', s => s.delete(key));
// عدد ملفات السورة: البسملة (لو مش الفاتحة ولا التوبة) + كل آية
const offCount = n => (Q.ayahs ? Q.ayahs.length : 0) + (n !== 1 && n !== 9 ? 1 : 0);
const fmtSize = b => {
  const n = Number(b) || 0;
  if (n >= 1048576) return AR((Math.round(n / 104857.6) / 10).toFixed(1)) + ' ميجا';
  return AR(Math.max(1, Math.round(n / 1024))) + ' كيلو';
};
// التحميل بـ٤ طلبات متوازية، والتقدم بيظهر في الزرار
async function downloadSurahAudio(n, onProg) {
  const rec = Q.reciter, jobs = [];
  if (n !== 1 && n !== 9) jobs.push({ a: -2, url: basmalaUrl() });
  for (let i = 0; i < Q.ayahs.length; i++) jobs.push({ a: i, url: ayahUrl(i) });
  let next = 0, done = 0, bytes = 0, failed = null;
  const worker = async () => {
    while (!failed) {
      const i = next++;
      if (i >= jobs.length) return;
      const it = jobs[i];
      try {
        const r = await fetch(it.url, { cache: 'force-cache' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const buf = await r.arrayBuffer();
        await offPutFile(offKey(rec, n, it.a), buf);
        bytes += buf.byteLength; done++;
        if (onProg) onProg(done, jobs.length);
      } catch (e) { failed = failed || e; return; }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (failed) throw failed;
  await offTx(OFF_META, 'readwrite', s => s.put({ count: jobs.length, bytes, at: Date.now(), reciter: rec }, offMetaKey(rec, n)));
  return { count: jobs.length, bytes };
}
async function deleteSurahAudio(n) {
  const rec = Q.reciter, meta = await offMeta(rec, n);
  const count = Math.max(offCount(n), (meta && meta.count) || 0);
  const keys = [];
  if (n !== 1 && n !== 9) keys.push(offKey(rec, n, -2));
  for (let i = 0; i < count; i++) keys.push(offKey(rec, n, i));
  for (const k of keys) await offDelFile(k);
  await offTx(OFF_META, 'readwrite', s => s.delete(offMetaKey(rec, n)));
}
// التشغيل: من الجهاز لو السورة محمّلة، وإلا من الشبكة
function releaseAudioUrl() { if (audioObjUrl) { try { URL.revokeObjectURL(audioObjUrl); } catch (_) {} audioObjUrl = null; } }
async function audioSource(it) {
  if (!Q.cur) return { url: it.url, offline: false };
  try {
    const meta = await offMeta(Q.reciter, Q.cur);
    if (!meta) return { url: it.url, offline: false };
    const buf = await offGetFile(offKey(Q.reciter, Q.cur, it.ayah));
    if (!buf) return { url: it.url, offline: false };
    releaseAudioUrl();
    audioObjUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/mpeg' }));
    return { url: audioObjUrl, offline: true };
  } catch (_) { return { url: it.url, offline: false }; }
}
function showAudioTag() {
  const el = qs('#qAudioMsg');
  if (el) { el.className = 'qmsg'; el.textContent = QT('audio.offlineTag'); el.hidden = false; setTimeout(() => { if (el.textContent === QT('audio.offlineTag')) el.hidden = true; }, 4000); }
}
// صف التحميل في القارئ: بيوريك الحالة (محمّلة/مش محمّلة) وحجمها
async function renderOfflineRow() {
  const btn = qs('#qOffBtn'), info = qs('#qOffInfo');
  if (!btn || !Q.cur) return;
  let meta = null;
  try { meta = await offMeta(Q.reciter, Q.cur); } catch (_) {}
  btn.disabled = false;
  if (meta) {
    btn.dataset.mode = 'delete'; btn.textContent = QT('audio.delete');
    info.textContent = QT('audio.downloaded', { size: fmtSize(meta.bytes) });
  } else {
    btn.dataset.mode = 'download'; btn.textContent = QT('audio.download');
    info.textContent = QT('audio.size', { size: '≈ ' + fmtSize(offCount(Q.cur) * AYAH_EST_BYTES) });
  }
}
async function onOfflineClick() {
  const btn = qs('#qOffBtn');
  if (!btn || !Q.cur || btn.disabled) return;
  if (btn.dataset.mode === 'delete') {
    btn.disabled = true;
    try { await deleteSurahAudio(Q.cur); if (window.noorToast) noorToast(QT('audio.deleted')); }
    catch (e) { console.warn('offline delete', e); if (window.noorToast) noorToast(QT('audio.fail'), true); }
    btn.disabled = false; renderOfflineRow(); return;
  }
  btn.disabled = true;
  const total = offCount(Q.cur);
  try {
    const res = await downloadSurahAudio(Q.cur, (d, t) => { btn.textContent = QT('audio.downloading', { done: AR(d), total: AR(t) }); });
    if (window.noorToast) noorToast(QT('audio.downloaded', { size: fmtSize(res.bytes) }));
  } catch (e) {
    console.warn('offline download', e);
    if (window.noorToast) noorToast(QT('audio.fail') + ' (' + total + ')', true);
  }
  btn.disabled = false; renderOfflineRow();
}

/* ==================== بحث في كلمات القرآن ====================
   الفهرس بيتبني في الذاكرة من نفس ملفات السور المحلية، والنص المعروض هو النص الأصلي بالحرف:
   التطبيع بيتم على نسخة مؤقتة للبحث بس، والخريطة بترجع مكان الكلمة في النص الأصلي
   عشان نعلّمها من غير ما نغير ولا حرف ولا حركة. */
const QS = { idx: null, building: null, timer: null };
const SEARCH_MAX = 100;
const isMark = ch => /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06E5\u06E6\u08F0-\u08F2\u0653-\u0655]/.test(ch);
// نسخة البحث + خريطة (مكان كل حرف في النسخة دي جوه النص الأصلي)
// variant = بديل الرسم العثماني: الواو اللي بتتكتب مكان الألف (الصلوة/الزكوة)
function normMap(s, variant) {
  let key = '', map = [];
  for (let i = 0; i < s.length; i++) {
    let ch = s[i];
    if (isMark(ch) || ch === '\u0621') continue; // التشكيل وعلامات الوقف والهمزة المفردة
    if (ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ٱ' || ch === 'ٲ' || ch === 'ٳ') ch = 'ا';
    else if (ch === 'ى' || ch === 'ئ') ch = 'ي';
    else if (ch === 'ة') ch = 'ه';
    else if (ch === 'ؤ') ch = 'و';
    if (variant && ch === 'و') ch = 'ا';
    key += ch; map.push(i);
  }
  return { key, map };
}
const normQuery = (s, variant) => normMap(String(s || ''), variant).key.replace(/\s+/g, ' ').trim();
async function buildSearchIndex() {
  if (QS.idx) return QS.idx;
  if (QS.building) return QS.building;
  QS.building = (async () => {
    if (!Q.meta || !Q.meta.length) { try { Q.meta = await qget('data/surahs.json'); } catch (_) { Q.meta = []; } }
    const N = (Q.meta && Q.meta.length) || 114, out = [];
    let next = 1;
    const worker = async () => {
      while (next <= N) {
        const n = next++;
        const ayahs = await qget('data/q/' + n + '.json');
        out[n - 1] = (Array.isArray(ayahs) ? ayahs : []).map(t => ({ t, k: normMap(t, false).key, v: normMap(t, true).key }));
      }
    };
    await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
    QS.idx = out;
    return out;
  })().catch(e => { QS.building = null; throw e; });
  return QS.building;
}
// درجة المطابقة: ٣ كلمة كاملة، ٢ بداية كلمة، ١ جوه الكلمة
function matchTier(key, q) {
  let i = key.indexOf(q);
  if (i < 0) return 0;
  let best = 1;
  while (i >= 0) {
    const before = i === 0 || key[i - 1] === ' ';
    const end = i + q.length;
    const after = end >= key.length || key[end] === ' ';
    if (before && after) return 3;
    if (before) best = 2;
    i = key.indexOf(q, i + 1);
  }
  return best;
}
function searchQuran(raw, limit) {
  const q = normQuery(raw, false), qv = normQuery(raw, true);
  if (!q) return { q, total: 0, items: [] };
  const idx = QS.idx || [], hits = [], loose = [];
  for (let s = 0; s < idx.length; s++) {
    const ayat = idx[s] || [];
    for (let a = 0; a < ayat.length; a++) {
      const it = ayat[a];
      const tier = matchTier(it.k, q);
      if (tier) hits.push({ s: s + 1, a, tier });
      // بديل الرسم العثماني (و مكان الألف) — للكلمات من ٣ حروف وطالع، وإلا بيبقى تشويش
      else if (qv && qv.length >= 3 && it.v.indexOf(qv) >= 0) loose.push({ s: s + 1, a, tier: 0 });
    }
  }
  hits.sort((x, y) => y.tier - x.tier || x.s - y.s || x.a - y.a);
  const all = hits.concat(loose);
  const surahs = new Set(all.map(x => x.s)).size;
  return { q, qv, total: all.length, surahs, items: all.slice(0, limit || SEARCH_MAX) };
}
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// مقتطف من النص الأصلي بالحرف، والكلمة المطابقة معلّمة <mark> من غير أي تعديل في النص
function snippetHtml(hit, q, qv) {
  const it = QS.idx[hit.s - 1] && QS.idx[hit.s - 1][hit.a];
  if (!it) return '';
  const variant = hit.tier === 0;
  const key = variant ? qv : q;
  const { key: nk, map } = normMap(it.t, variant);
  const pos = nk.indexOf(key);
  if (pos < 0 || !map.length) return escHtml(it.t.slice(0, 90));
  let from = map[pos], to = map[Math.min(pos + key.length, nk.length) - 1] + 1;
  while (from > 0 && isMark(it.t[from - 1])) from--;      // مانقطعش حركة عن حرفها
  while (to < it.t.length && isMark(it.t[to])) to++;
  const ctx = 45;
  const a = Math.max(0, from - ctx), b = Math.min(it.t.length, to + ctx);
  return (a > 0 ? '…' : '') + escHtml(it.t.slice(a, from)) + '<mark>' + escHtml(it.t.slice(from, to)) + '</mark>' +
    escHtml(it.t.slice(to, b)) + (b < it.t.length ? '…' : '');
}
function clearWordSearch() {
  const box = qs('#qwResults'), note = qs('#qwNote');
  if (box) { box.hidden = true; box.innerHTML = ''; }
  if (note) { note.hidden = true; note.className = 'qmsg'; note.textContent = ''; }
  if (qs('#surahList')) qs('#surahList').hidden = false;
  renderResumeList(!!(qs('#qSearch') && qs('#qSearch').value.trim()));
}
async function runWordSearch(raw) {
  const q = String(raw || '').trim();
  const box = qs('#qwResults'), note = qs('#qwNote');
  if (!q) { clearWordSearch(); return; }
  if (qs('#surahList')) qs('#surahList').hidden = true;
  note.className = 'qmsg'; note.hidden = false; note.textContent = QT('search.building');
  box.hidden = true; box.innerHTML = '';
  try { await buildSearchIndex(); }
  catch (e) { console.warn('search index', e); note.textContent = QT('search.fail'); return; }
  if (qs('#qwSearch').value.trim() !== q) return; // المستخدم كتب حاجة تانية وإحنا بنجهز
  const res = searchQuran(q, SEARCH_MAX);
  if (!res.total) { note.textContent = QT('search.none'); return; }
  note.hidden = true; note.textContent = '';
  const head = QT('search.count', { n: AR(res.total), surahs: AR(res.surahs) }) + (res.total > res.items.length ? ' · ' + QT('search.more', { shown: AR(res.items.length), total: AR(res.total) }) : '');
  const rows = res.items.map(h => {
    const meta = Q.meta[h.s - 1] || {};
    return '<li data-s="' + h.s + '" data-a="' + h.a + '"><div class="rh"><b>' + escHtml(meta.name || h.s) + '</b><small>' +
      escHtml(QT('search.ayah', { n: AR(h.a + 1) })) + '</small></div><div class="rt">' + snippetHtml(h, res.q, res.qv) + '</div>' +
      (h.tier === 0 ? '<span class="rbadge">' + escHtml(QT('search.approx')) + '</span>' : '') + '</li>';
  }).join('');
  box.innerHTML = '<p class="rhead">' + escHtml(head) + '</p><ul>' + rows + '</ul>';
  box.hidden = false;
}
// فتح نتيجة البحث في القارئ على نفس الآية
async function openSearchHit(s, a) {
  clearWordSearch();
  await openSurah(s);
  if (Q.cur !== s) return;
  goToAyah(a);
  Q.pos = a; saveReadPos(s, a);
}
document.addEventListener('click', e => {
  const hit = e.target.closest('#qwResults li');
  if (hit) { openSearchHit(+hit.dataset.s, +hit.dataset.a); return; }
  if (e.target.id === 'qStop') { stopAudio(); return; }
  if (e.target.id === 'qOffBtn') { onOfflineClick(); return; }
});
document.addEventListener('input', e => {
  if (e.target.id !== 'qwSearch') return;
  if (QS.timer) clearTimeout(QS.timer);
  const v = e.target.value;
  QS.timer = setTimeout(() => { QS.timer = null; runWordSearch(v); }, 300);
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'qwSearch' && e.key === 'Enter') { if (QS.timer) clearTimeout(QS.timer); runWordSearch(e.target.value); }
});
(function initSearchTexts() {
  const lbl = qs('#qwLbl'), inp = qs('#qwSearch'), hint = qs('#qwHint'), stop = qs('#qStop');
  if (lbl) lbl.textContent = QT('search.title');
  if (inp) inp.placeholder = QT('search.placeholder');
  if (hint) hint.textContent = QT('search.hint');
  if (stop) stop.textContent = QT('audio.stop');
})();
