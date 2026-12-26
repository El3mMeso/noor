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
const Q = { meta: [], cur: null, ayahs: [], tafsir: null, audio: new Audio(), idx: -1, all: false, queue: [], qi: 0, loadErr: null };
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

async function initQuran() {
  try {
    Q.meta = await qget('data/surahs.json');
  } catch (e) {
    Q.meta = [];
    showMsg('#qMsg', 'مش قادر أحمّل قائمة السور. تأكد من الاتصال بالإنترنت مرة واحدة على الأقل.', () => initQuran());
    return;
  }
  Q.reciter = localStorage.getItem('noor.reciter') || RECITERS[0][0];
  Q.tafKey = localStorage.getItem('noor.tafsir') || 'ar.muyassar';
  qs('#reciterSel').innerHTML = RECITERS.map(r => `<option value="${r[0]}">${r[1]}</option>`).join(''); qs('#reciterSel').value = Q.reciter;
  qs('#tafsirSel').innerHTML = TAFSIRS.map(r => `<option value="${r[0]}">${r[1]}</option>`).join(''); qs('#tafsirSel').value = Q.tafKey;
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
async function openSurah(n) {
  const m = Q.meta[n - 1]; if (!m) return;
  stopAudio(); Q.cur = n; Q.ayahs = []; Q.pos = -1; Q.posReady = false;
  showMsg('#qMsg', 'جارٍ تحميل السورة…');
  try {
    const ayahs = await qget(`data/q/${n}.json`);
    if (!Array.isArray(ayahs) || !ayahs.length) throw new Error('empty surah file');
    Q.ayahs = ayahs;
    await loadTafsir();
  } catch (e) {
    console.warn('openSurah', e);
    Q.loadErr = e;
    showMsg('#qMsg', `مش قادر أحمّل سورة ${m.name}. السورة بتتحمل أول مرة بس؛ لو النت واقف أو الملف مش موجود هتفضل مش متاحة. جرّب تاني.`, () => openSurah(n));
    return;
  }
  Q.loadErr = null; hideMsg('#qMsg');
  qs('#qList').hidden = true; qs('#qReader').hidden = false; qs('#qTitle').textContent = m.name;
  const bism = (n !== 1 && n !== 9) ? '<div class="bism">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : '';
  qs('#qAyahs').innerHTML = bism + Q.ayahs.map((t, i) => `<div class="ay" id="ay${i}"><div class="at">${t} <span class="no">﴿${AR(i + 1)}﴾</span></div>
    <div class="ctl"><button data-play="${i}">▶ استماع</button><button data-tf="${i}">تفسير</button><button data-share="${i}">${QT('share.ayah')}</button></div><div class="tf" hidden></div></div>`).join('');
  qs('#tafsirSrc').textContent = tafsirSource();
  hideMsg('#qAudioMsg');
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
async function loadTafsir() { Q.tafsir = Q.tafKey ? await qget(`data/${Q.tafKey}/${Q.cur}.json`) : null; }
function showTafsir(i) {
  const box = qs(`#ay${i} .tf`);
  if (!Q.tafsir) { box.textContent = 'اختر تفسيرًا من القائمة أعلاه.'; }
  else { let t = Q.tafsir[i] || '', pre = ''; if (!t.trim()) { let j = i; while (j > 0 && !(Q.tafsir[j] || '').trim()) j--; t = Q.tafsir[j] || ''; pre = 'تفسير مشترك مع الآيات السابقة (من الآية ' + AR(j + 1) + '):\n'; } box.textContent = pre + t; }
  box.hidden = !box.hidden;
}
const ayahUrl = i => `https://everyayah.com/data/${Q.reciter}/${pad(Q.cur)}${pad(i + 1)}.mp3`;
const basmalaUrl = () => `https://everyayah.com/data/${Q.reciter}/001001.mp3`;
// قائمة التشغيل: البسملة تُسمع قبل أي سورة غير الفاتحة والتوبة
function buildQueue(from, all) {
  const q = [];
  if (all && from === 0 && Q.cur !== 1 && Q.cur !== 9) q.push({ url: basmalaUrl(), ayah: -1 });
  if (all) { for (let k = from; k < Q.ayahs.length; k++) q.push({ url: ayahUrl(k), ayah: k }); }
  else q.push({ url: ayahUrl(from), ayah: from });
  return q;
}
function markPlaying(i) {
  document.querySelectorAll('.ay.playing').forEach(e => e.classList.remove('playing'));
  if (i < 0) return;
  const el = qs('#ay' + i); if (el) { el.classList.add('playing'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}
function playQueueItem() {
  const it = Q.queue[Q.qi]; if (!it) return stopAudio();
  Q.idx = it.ayah; markPlaying(it.ayah);
  Q.audio.src = it.url;
  const p = Q.audio.play();
  if (p && p.catch) p.catch(err => { if (err && err.name === 'AbortError') return; audioFailed(err); });
}
function audioFailed(err) {
  console.warn('audio', err);
  stopAudio();
  showMsg('#qAudioMsg', 'تعذر تشغيل التلاوة. التلاوة بتتبث من الإنترنت، فتأكد من الاتصال وحاول تاني.', () => { if (Q.queue.length) { Q.qi = 0; playQueueItem(); } });
}
function playAyah(i, all) {
  Q.all = !!all; Q.queue = buildQueue(i, Q.all); Q.qi = 0;
  hideMsg('#qAudioMsg');
  playQueueItem();
}
function stopAudio() { try { Q.audio.pause(); } catch (_) {} Q.idx = -1; Q.queue = []; Q.qi = 0; markPlaying(-1); }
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
  if (e.target.id === 'tafsirSel') { Q.tafKey = e.target.value; localStorage.setItem('noor.tafsir', Q.tafKey); try { await loadTafsir(); } catch (err) { showMsg('#qMsg', 'تعذر تحميل التفسير المختار.', () => loadTafsir()); return; } qs('#tafsirSrc').textContent = tafsirSource(); document.querySelectorAll('.tf').forEach(b => { b.hidden = true; }); }
});
document.addEventListener('input', e => { if (e.target.id === 'qSearch') renderSurahs(e.target.value); });
initQuran();
