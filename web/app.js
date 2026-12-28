// إصدار التطبيق: يُحدَّث مع كل إصدار (انظر RELEASE.md) ويُقارَن بملف version.json على الموقع
const APP_VERSION = '1.1.7', APP_VERSION_CODE = 10;
// المدينة، خط الطول/العرض، المنطقة الزمنية، وطريقة الحساب المعتمدة فيها
const CITIES = [
  ['القاهرة', 30.0444, 31.2357, 'Africa/Cairo', 'egypt'], ['الإسكندرية', 31.2001, 29.9187, 'Africa/Cairo', 'egypt'],
  ['الجيزة', 30.0131, 31.2089, 'Africa/Cairo', 'egypt'], ['أسوان', 24.0889, 32.8998, 'Africa/Cairo', 'egypt'],
  ['المنيا', 28.1099, 30.7503, 'Africa/Cairo', 'egypt'], ['مكة المكرمة', 21.4225, 39.8262, 'Asia/Riyadh', 'makkah'],
  ['المدينة المنورة', 24.4672, 39.6111, 'Asia/Riyadh', 'makkah'], ['الرياض', 24.7136, 46.6753, 'Asia/Riyadh', 'makkah'],
  ['دبي', 25.2048, 55.2708, 'Asia/Dubai', 'dubai'], ['القدس', 31.7683, 35.2137, 'Asia/Jerusalem', 'mwl'],
  ['عمّان', 31.9454, 35.9284, 'Asia/Amman', 'mwl'], ['الدار البيضاء', 33.5731, -7.5898, 'Africa/Casablanca', 'mwl'],
  ['إسطنبول', 41.0082, 28.9784, 'Europe/Istanbul', 'mwl'], ['لندن', 51.5074, -0.1278, 'Europe/London', 'mwl'],
];
const NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
const $ = s => document.querySelector(s);
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('noor.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('noor.' + k, JSON.stringify(v)); } catch {} },
};
// نصوص الأذكار بتتحط جوه HTML، فأي قوس زاوية في النص بيكسر العرض، فبنهرّبها الأول
const escTxt = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ADHANS = [['', 'نغمة قصيرة (بدون أذان)'], ['audio/adhan1.mp3', 'المؤذن ١'], ['audio/adhan2.mp3', 'المؤذن ٢'], ['audio/adhan3.mp3', 'المؤذن ٣ (أذان قصير)'], ['audio/adhan4.mp3', 'المؤذن ٤']];
const IQAMA_DEFAULT = { fajr: 20, dhuhr: 10, asr: 10, maghrib: 5, isha: 10 };
const S = Object.assign({ adhan: 'audio/adhan3.mp3', city: 0, geo: null, method: 'egypt', methodAuto: true, hanafi: false, h12: true, notify: false, sound: false, adhkarRem: false, preAdhan: false, preAdhanLead: 10, iqama: false, theme: 'day', iqamaMin: null },
  store.get('settings', {}));
S.iqamaMin = Object.assign({}, IQAMA_DEFAULT, S.iqamaMin || {}); // إعدادات قديمة محفوظة قبل ما الإقامة توجد
const save = () => store.set('settings', S);
// نصوص الواجهة الجديدة من القاموس العربي/الإنجليزي (i18n.js)
const T = (k, v) => (window.NoorText ? NoorText.t(k, v) : k);
const iqamaMinutes = k => { const n = Number(S.iqamaMin && S.iqamaMin[k]); return Number.isFinite(n) && n >= 0 ? Math.min(90, Math.round(n)) : IQAMA_DEFAULT[k]; };
// المظهر: الافتراضي هو شكل التطبيق الحالي (نهاري)، والليلي اختياري، وفيه كمان اختيار يتبع النظام
const THEMES = ['system', 'day', 'night'], DEFAULT_THEME = 'day';
function applyTheme() { try { document.documentElement.dataset.theme = THEMES.includes(S.theme) ? S.theme : DEFAULT_THEME; } catch (_) {} }
// رسالة قصيرة أسفل الشاشة بدل ما نسيب المستخدم من غير رد
let toastT = null;
function toast(msg, warn) {
  const el = $('#toast'); if (!el) return;
  el.textContent = msg || ''; el.className = 'toast' + (warn ? ' warn' : ''); el.hidden = !msg;
  if (toastT) clearTimeout(toastT);
  if (msg) toastT = setTimeout(() => { el.hidden = true; }, 3200);
}
window.noorToast = toast;
const GEO_TTL = 30 * 24 * 3600 * 1000; // الموقع المحفوظ ينتهي بعد 30 يوم

// طريقة الحساب الافتراضية حسب المكان
// الترتيب مهم: صندوق الإمارات قبل صندوق مكة، لأن دبي (٢٥.٢، ٥٥.٣) جوّه الاتنين.
// الحد الغربي ٥١.٦ عشان الدوحة (٥١.٥٣) تفضل على أم القرى زي الأول.
function methodFor(lat, lon) {
  if (lat > 22 && lat < 27 && lon > 51.6 && lon < 57) return 'dubai';
  if (lat > 22 && lat < 32 && lon > 24 && lon < 37) return 'egypt';
  if (lat > 15 && lat < 33 && lon > 34 && lon < 56) return 'makkah';
  return 'mwl';
}
function savedGeo() {
  const g = S.geo;
  if (!g || typeof g.lat !== 'number' || typeof g.lon !== 'number') return null;
  if (!g.at || Date.now() - g.at > GEO_TTL) return null; // منتهي: نتجاهله
  return g;
}
function place() {
  const g = savedGeo();
  if (g) return { name: 'موقعك الحالي', lat: g.lat, lon: g.lon, tz: null };
  const c = CITIES[S.city] || CITIES[0];
  return { name: c[0], lat: c[1], lon: c[2], tz: c[3] };
}
// فرق التوقيت (بالساعات) للمنطقة الزمنية في تاريخ معين، مع مراعاة التوقيت الصيفي
function tzOffset(tz, date) {
  if (!tz) return -date.getTimezoneOffset() / 60;
  const noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(noon);
  const g = t => +parts.find(p => p.type === t).value;
  const asUTC = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'));
  return Math.round((asUTC - Math.floor(noon.getTime() / 60000) * 60000) / 36e5 * 4) / 4;
}
// تاريخ اليوم في منطقة المدينة نفسها، مش تاريخ الجهاز (بنحطه ١٢ الظهر عشان ما يتزحلقش يوم)
function cityDate(tz, now) {
  const d = now || new Date();
  if (tz) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d);
      const g = t => +parts.find(p => p.type === t).value;
      return new Date(g('year'), g('month') - 1, g('day'), 12);
    } catch (_) { /* منطقة مش معروفة: بنرجع لتاريخ الجهاز */ }
  }
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
}
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
// فرق التوقيت عند لحظة معينة، مش عند الظهر: في يوم تغيير التوقيت الصيفي الصلوات مش كلها على نفس الفرق
function offsetAt(tz, ms) {
  if (!tz) return -new Date(ms).getTimezoneOffset() / 60;
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(ms));
    const g = t => +parts.find(p => p.type === t).value;
    const asUTC = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second'));
    return (asUTC - Math.floor(ms / 1000) * 1000) / 36e5;
  } catch (_) { return -new Date(ms).getTimezoneOffset() / 60; }
}
// التاريخ الهجري (تقويم أم القرى) للحظة معينة في منطقة المدينة
function hijriAt(tz, ms) {
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', { timeZone: tz || undefined, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(ms));
    const g = t => +parts.find(p => p.type === t).value;
    return { y: g('year'), m: g('month'), d: g('day') };
  } catch (_) { return null; }
}
// هل الليلة اللي بتبدأ عند مغرب اليوم ده ليلة رمضان؟
// اليوم الهجري بيبدأ عند المغرب، والتقويم في المتصفح بيقلب التاريخ عند نص الليل،
// فاليوم الهجري بتاع الليلة = تاريخ اليوم اللي بعده. بنقراه في ظهر اليوم اللي بعده بتوقيت المدينة.
// يعني المغرب بتاع آخر يوم في شعبان بيدخل أول رمضان (العشاء ١٢٠)، والمغرب بتاع آخر يوم في رمضان
// بيدخل أول شوال (العشاء يرجع ٩٠).
function isRamadanNight(tz, day) {
  const noon = toInstant(addDays(day, 1), 12, tz);
  if (isNaN(noon)) return false;
  const h = hijriAt(tz, noon.getTime());
  return !!h && h.m === 9;
}
function computeTimes(p, day, tz, extra) {
  const t = Prayer.compute(day, p.lat, p.lon, tz, Object.assign({ method: S.method, hanafi: S.hanafi }, extra || {}));
  // كل وقت بياخد فارق التوقيت بتاعه هو، مش فارق الظهر (ومنطقة الجهاز كمان لو مفيش مدينة)
  for (const k in t) {
    if (typeof t[k] !== 'number' || !isFinite(t[k])) continue;
    const off = offsetAt(p.tz, toInstant(day, t[k], p.tz).getTime());
    if (Math.abs(off - tz) > 1e-9) t[k] = ((t[k] + off - tz) % 24 + 24) % 24;
  }
  return t;
}
function timesFor(date) {
  const p = place(), day = cityDate(p.tz, date), tz = tzOffset(p.tz, day);
  let t = computeTimes(p, day, tz);
  // أم القرى: العشاء ٩٠ دقيقة بعد المغرب، و١٢٠ في ليالي رمضان (قاعدة التقويم نفسه)
  const M = Prayer.METHODS[S.method];
  if (M && M.ishaMin && isRamadanNight(p.tz, day)) t = computeTimes(p, day, tz, { ishaMin: 120 });
  return { p, tz, day, t };
}
// يحول وقتًا عشريًا (بتوقيت المدينة) في يوم المدينة إلى لحظة مطلقة (Date).
// tz هنا اسم المنطقة، والفارق بيتحسب عند اللحظة نفسها مش مرة واحدة.
function toInstant(day, hour, tz) {
  if (typeof hour !== 'number' || !isFinite(hour)) return new Date(NaN);
  const base = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate());
  let ms = base + hour * 36e5;
  // لو مفيش مدينة (موقع حالي) offsetAt بيرجع فارق منطقة الجهاز
  for (let i = 0; i < 3; i++) {
    const next = base + (hour - offsetAt(tz, ms)) * 36e5;
    if (Math.abs(next - ms) < 500) return new Date(next);
    ms = next;
  }
  return new Date(ms);
}
const ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const PRAYERS = ORDER.filter(k => k !== 'sunrise'); // الشروق مش صلاة ومش داخل العد التنازلي
function schedule(now) {
  const out = [], today = cityDate(place().tz, now);
  for (const off of [-1, 0, 1]) {
    const d = addDays(today, off);
    const { t, p } = timesFor(d);
    for (const k of PRAYERS) { const at = toInstant(d, t[k], p.tz); if (!isNaN(at)) out.push({ k, at }); }
  }
  return out.sort((a, b) => a.at - b.at);
}
function renderTimes() {
  const now = new Date(), { p, t } = timesFor(now);
  const sch = schedule(now), next = sch.find(x => x.at > now);
  $('#cityLabel').textContent = p.name;
  $('#methodNote').textContent = 'طريقة الحساب: ' + Prayer.METHODS[S.method].name + (S.methodAuto ? ' (حسب المدينة)' : ' (يدوي)') + (S.hanafi ? ' · العصر حنفي' : '');
  $('#highLatNote').hidden = !t.highLat;
  $('#times').innerHTML = ORDER.map(k => `<li class="${next && k === next.k ? 'next' : ''}" data-k="${k}"><span>${NAMES[k]}</span><span class="tm">${Prayer.fmt(t[k], S.h12)}</span></li>`).join('');
  tick();
}
function tick() {
  const now = new Date();
  renderIqama(now);
  const next = schedule(now).find(x => x.at > now);
  if (!next) return;
  let s = Math.floor((next.at - now) / 1000);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
  $('#nextName').textContent = NAMES[next.k];
  $('#countdown').textContent = [h, m, sec].map(n => String(n).padStart(2, '0')).join(':');
  document.querySelectorAll('#times li').forEach(li => li.classList.toggle('next', li.dataset.k === next.k));
  if (next.k !== window._lastNext) { window._lastNext = next.k; if (window._init) renderTimes(); }
}
const hijriText = d => new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
const gregText = d => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
function renderDates() {
  const d = cityDate(place().tz, new Date());
  $('#hijri').textContent = hijriText(d);
  $('#greg').textContent = gregText(d);
}
// ---- الأذكار
let cat = 'morning';
// مفتاح اليوم بالتوقيت المحلي للجهاز، مش UTC (كان بيصفّر 2 الفجر في مصر)
const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function progress() { const p = store.get('adhkarProgress', {}); return p.day === todayKey() ? p : { day: todayKey() }; }
function renderAdhkar() {
  $('#adhkarCats').innerHTML = Object.entries(ADHKAR).map(([k, v]) => `<button data-c="${k}" class="${k === cat ? 'on' : ''}">${v.title}</button>`).join('');
  const p = progress();
  $('#adhkarList').innerHTML = ADHKAR[cat].items.map((it, i) => {
    const done = p[cat + i] || 0, left = Math.max(0, it.n - done);
    return `<div class="dhikr ${left === 0 ? 'done' : ''}"><div class="tx">${escTxt(it.t)}</div><div class="src">${it.w ? "<b class=\"weak\">فيه خلاف في ثبوته</b> " : ""}${escTxt(it.s)}</div>
      <div class="ctl"><span>التكرار: ${it.n}</span><button class="cnt" data-i="${i}">${left === 0 ? '✓ تم' : 'المتبقي ' + left}</button><button class="shr" data-shr="${i}">${T('share.dhikr')}</button></div></div>`;
  }).join('');
}
// ---- المسبحة
let tCount = store.get('tasbeehCount', 0), tTotal = store.get('tasbeehTotal', 0);
function renderTasbeeh() { $('#tapCount').textContent = tCount; $('#tasbeehTotal').textContent = 'الإجمالي: ' + tTotal; }
// ---- القبلة
let heading = 0;
function renderQibla() {
  const p = place(), q = Prayer.qibla(p.lat, p.lon);
  $('#qiblaDeg').textContent = Math.round(q) + '° من الشمال';
  $('#needle').style.transform = `rotate(${q - heading}deg)`;
}
// ---- التنبيهات
let adhanAudio = null;
// في التطبيق الأصلي صوت الأذان بيتحزم مرة واحدة بس في res/raw (قناة التنبيه لازم تقرا من raw)،
// فملفات web/audio بتتشال من الأبلكيشن. بنسأل الإضافة عن مسار الملف في الكاش ونشغّله من هناك.
const ADHAN_RAW = ['adhan1', 'adhan2', 'adhan3', 'adhan4'];
const adhanRawName = p => { const m = /(adhan[1-4])\.mp3$/.exec(p || ''); return m ? m[1] : 'noor_tone'; };
const adhanUriCache = {};
async function adhanSource(path) {
  const P = nativePlugins(); const NS = P && P.NoorSystem;
  if (!NS || !NS.adhanUri) return path; // المتصفح: الملف المجمّع زي ما هو
  const name = adhanRawName(path);
  if (adhanUriCache[name]) return adhanUriCache[name];
  try {
    const r = await NS.adhanUri({ name });
    if (r && r.uri) {
      const url = (window.Capacitor && Capacitor.convertFileSrc) ? Capacitor.convertFileSrc(r.uri) : r.uri;
      adhanUriCache[name] = url;
      return url;
    }
  } catch (e) { console.warn('adhan uri', e); }
  return path;
}
async function playAdhan() {
  if (!S.adhan) return beep();
  stopAdhan();
  const src = await adhanSource(S.adhan);
  adhanAudio = new Audio(src);
  adhanAudio.play().catch(() => beep());
}
function stopAdhan() { if (adhanAudio) { adhanAudio.pause(); adhanAudio = null; } }
function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 660; g.gain.setValueAtTime(.2, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + 1.5); o.start(); o.stop(c.currentTime + 1.5); } catch {} }
async function notify(title, body) {
  if (S.sound) playAdhan();
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) reg.showNotification(title, { body, icon: 'icon.svg', tag: title, lang: 'ar', dir: 'rtl' }); else new Notification(title, { body, icon: 'icon.svg' }); } catch { try { new Notification(title, { body }); } catch {} }
}
const fired = new Set(store.get('fired', []));
function checkAlerts() {
  const now = new Date();
  if (S.notify) for (const x of schedule(now)) {
    const id = x.k + x.at.toISOString();
    if (x.at <= now && now - x.at < 90e3 && !fired.has(id)) { fired.add(id); store.set('fired', [...fired].slice(-30)); notify('حان الآن وقت صلاة ' + NAMES[x.k], 'حيّ على الصلاة · ' + place().name); }
  }
  // تنبيه قبل الأذان والتطبيق مفتوح (الجدولة النظامية في scheduleNative): صف واحد، مدة واحدة
  if (S.preAdhan) {
    const m = Math.max(1, S.preAdhanLead || 10);
    for (const x of schedule(now)) {
      const at = new Date(x.at.getTime() - m * 60e3), id = 'pre' + m + x.k + x.at.toISOString();
      if (now >= at && now - at < 90e3 && !fired.has(id)) { fired.add(id); store.set('fired', [...fired].slice(-30)); notify(T('preadhan.title', { minutes: m, prayer: NAMES[x.k] }), T('preadhan.body', { city: place().name })); }
    }
  }
  if (S.adhkarRem) {
    const { t, p, day } = timesFor(now);
    const pts = [['morning', toInstant(day, t.fajr, p.tz).getTime() + 30 * 60e3, 'أذكار الصباح'], ['evening', toInstant(day, t.asr, p.tz).getTime() + 60 * 60e3, 'أذكار المساء']];
    for (const [c, at, nm] of pts) { const id = c + todayKey(); if (now >= at && now - at < 90e3 && !fired.has(id)) { fired.add(id); notify('وقت ' + nm, 'لا تنسَ وردك من ' + nm); } }
  }
}
// ---- عدّاد الإقامة: بعد دخول وقت الصلاة، لحد ما تخلص دقايق الإقامة المختارة
function iqamaState(now) {
  if (!S.iqama) return null;
  const { t, p, day } = timesFor(now), ms = now.getTime();
  for (const k of PRAYERS) {
    const at = toInstant(day, t[k], p.tz); if (isNaN(at)) continue;
    const mins = iqamaMinutes(k), end = at.getTime() + mins * 60e3;
    if (ms >= at.getTime() && ms < end) return { k, mins, left: Math.floor((end - ms) / 1000) };
  }
  return null;
}
function renderIqama(now) {
  const el = $('#iqamaCard'); if (!el) return;
  const st = iqamaState(now || new Date());
  if (!st) { el.hidden = true; return; }
  el.hidden = false;
  $('#iqamaName').textContent = 'الإقامة · ' + NAMES[st.k];
  $('#iqamaLeft').textContent = String(Math.floor(st.left / 60)).padStart(2, '0') + ':' + String(st.left % 60).padStart(2, '0');
  $('#iqamaLbl').textContent = T('iqama.duration') + ' · ' + st.mins + ' ' + T('iqama.minutes');
}
// ---- مشاركة كصورة: الرسم كله محلي بالـcanvas، مفيش صورة ولا نص بيطلع لأي سيرفر
async function shareTodayTimes() {
  if (!window.NoorShare) return;
  const now = new Date(), { p, t } = timesFor(now);
  try {
    await NoorShare.ready();
    const card = NoorShare.prayerCard({
      city: p.name, hijri: hijriText(now), greg: gregText(now),
      rows: PRAYERS.map(k => ({ name: NAMES[k], time: Prayer.fmt(t[k], S.h12) })),
      method: Prayer.METHODS[S.method].name,
    });
    const r = await NoorShare.shareOrDownload(card, 'noor-prayer-times-' + todayKey() + '.png', T('share.times'));
    if (r === 'downloaded') toast(T('share.done'));
    if (r === 'cancelled') toast(T('share.cancelled'));
  } catch (e) { console.warn('share times', e); toast(T('share.fail'), true); }
}
function shareDhikr(i) {
  const it = ADHKAR[cat] && ADHKAR[cat].items[i];
  if (!it || !window.NoorShare) return;
  NoorShare.ready()
    .then(() => NoorShare.shareOrDownload(NoorShare.dhikrCard({ text: it.t, source: it.s, count: it.n }), 'noor-dhikr-' + (i + 1) + '.png', T('share.card.dhikr')))
    .then(r => { if (r === 'downloaded') toast(T('share.done')); })
    .catch(e => { console.warn('share dhikr', e); toast(T('share.fail'), true); });
}
// ---- الإعدادات والربط
function initSettings() {
  $('#citySel').innerHTML = CITIES.map((c, i) => `<option value="${i}">${c[0]}</option>`).join('') + (savedGeo() ? '<option value="geo">موقعي الحالي</option>' : '');
  $('#citySel').value = savedGeo() ? 'geo' : S.city;
  $('#geoClear').hidden = !savedGeo();
  $('#adhanSel').innerHTML = ADHANS.map(a => `<option value="${a[0]}">${a[1]}</option>`).join(''); $('#adhanSel').value = S.adhan;
  $('#methodSel').innerHTML = Object.entries(Prayer.METHODS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
  $('#methodSel').value = S.method; $('#asrSel').value = S.hanafi ? 1 : 0; $('#hourSel').value = S.h12 ? 1 : 0;
  $('#notifyChk').checked = S.notify; $('#soundChk').checked = S.sound; $('#adhkarChk').checked = S.adhkarRem;
  // المظهر والتنبيهات الجديدة (نصوص من القاموس العربي/الإنجليزي)
  $('#themeSel').innerHTML = THEMES.map(k => `<option value="${k}">${T('theme.' + k)}</option>`).join('');
  $('#themeSel').value = THEMES.includes(S.theme) ? S.theme : DEFAULT_THEME;
  $('#themeLbl').textContent = T('settings.theme');
  $('#preAdhanChk').checked = !!S.preAdhan; $('#preAdhanSel').value = String(S.preAdhanLead || 10);
  $('#iqamaChk').checked = !!S.iqama; $('#iqamaLbl2').textContent = T('settings.iqama');
  $('#iqamaMins').hidden = !S.iqama;
  document.querySelectorAll('#iqamaMins input').forEach(inp => { inp.value = iqamaMinutes(inp.dataset.k); });
  $('#shareTimesBtn').textContent = T('share.times');
  // شرح الويدجت بيظهر في التطبيق الأندرويد بس (الإضافة مش موجودة على الويب ولا iOS)
  const wn = $('#widgetNote');
  if (wn) { const has = !!(nativePlugins() && nativePlugins().NoorWidget); wn.hidden = !has; if (has) wn.textContent = T('settings.widget'); }
}
var refresh = function () { save(); initSettings(); renderTimes(); renderQibla(); };
// ---- روابط الأقسام (hash) وزر الرجوع
const TABS = ['home', 'adhkar', 'quran', 'tasbeeh', 'qibla', 'settings'];
function activateTab(name, push) {
  if (!TABS.includes(name)) name = 'home';
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('active', s.id === name));
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  if (push !== false) { try { history.pushState({ tab: name }, '', '#' + name); } catch {} }
  window.scrollTo(0, 0);
}
window.noorRoute = {
  tab: n => activateTab(n, true),
  surah: n => { try { history.replaceState({ tab: 'quran', surah: n }, '', n ? '#quran/' + n : '#quran'); } catch {} },
};
function routeFromHash() {
  const h = (location.hash || '#home').slice(1), [tab, sub] = h.split('/');
  activateTab(tab || 'home', false);
  if (tab === 'quran' && sub) { const n = parseInt(sub, 10); if (n >= 1 && n <= 114 && Q && Q.meta && Q.meta.length) openSurah(n); }
}
window.addEventListener('hashchange', () => { const h = (location.hash || '#home').slice(1); if (document.querySelector('.tab.active')?.id !== h.split('/')[0]) routeFromHash(); });
window.addEventListener('popstate', () => {
  const st = history.state || {};
  const tab = st.tab || (location.hash || '#home').slice(1).split('/')[0];
  activateTab(tab, false);
});
document.addEventListener('click', e => {
  const tb = e.target.closest('nav button');
  if (tb) { activateTab(tb.dataset.tab, true); return; }
  const cb = e.target.closest('#adhkarCats button'); if (cb) { cat = cb.dataset.c; renderAdhkar(); return; }
  const ab = e.target.closest('.dhikr .cnt');
  if (ab) { const p = progress(), k = cat + ab.dataset.i, it = ADHKAR[cat].items[ab.dataset.i]; p[k] = Math.min(it.n, (p[k] || 0) + 1); store.set('adhkarProgress', p); renderAdhkar(); return; }
  const sb = e.target.closest('.dhikr .shr');
  if (sb) { shareDhikr(+sb.dataset.shr); return; }
});
$('#tapBtn').onclick = () => { tCount++; tTotal++; store.set('tasbeehCount', tCount); store.set('tasbeehTotal', tTotal); renderTasbeeh(); if (navigator.vibrate) navigator.vibrate(15); };
$('#resetTasbeeh').onclick = () => { tCount = 0; store.set('tasbeehCount', 0); renderTasbeeh(); };
$('#citySel').onchange = e => {
  if (e.target.value === 'geo') return;
  S.geo = null; S.city = +e.target.value;
  S.method = CITIES[S.city][4]; S.methodAuto = true; // طريقة الحساب تتبع المدينة
  refresh();
};
$('#methodSel').onchange = e => { S.method = e.target.value; S.methodAuto = false; refresh(); };
$('#asrSel').onchange = e => { S.hanafi = e.target.value === '1'; refresh(); };
$('#hourSel').onchange = e => { S.h12 = e.target.value === '1'; refresh(); };
$('#adhanSel').onchange = e => { S.adhan = e.target.value; save(); scheduleNative(); };
$('#adhanPreview').onclick = () => { if (adhanAudio) stopAdhan(); else playAdhan(); };
$('#soundChk').onchange = e => { S.sound = e.target.checked; save(); scheduleNative(); };
$('#adhkarChk').onchange = e => { S.adhkarRem = e.target.checked; save(); if (e.target.checked && !isNativeApp()) askPerm(); scheduleNative(); };
// في التطبيق الأصلي إذن الإشعارات بيتطلب من الإضافة نفسها، وaskPerm بتاعة المتصفح بترجع رفض دايمًا فبتكتب رسالة غلط
$('#notifyChk').onchange = async e => { S.notify = e.target.checked; save(); if (S.notify && !isNativeApp()) await askPerm(); scheduleNative(); };
// التنبيهات الجديدة: كل واحدة ليها صفها وقناتها، ومقفولة افتراضيًا
$('#preAdhanChk').onchange = e => { S.preAdhan = e.target.checked; save(); if (e.target.checked && !isNativeApp()) askPerm(); scheduleNative(); };
$('#preAdhanSel').onchange = e => { S.preAdhanLead = Number(e.target.value) === 20 ? 20 : 10; save(); if (S.preAdhan) scheduleNative(); };
$('#iqamaChk').onchange = e => { S.iqama = e.target.checked; save(); $('#iqamaMins').hidden = !S.iqama; scheduleNative(); renderIqama(); };
document.querySelectorAll('#iqamaMins input').forEach(inp => {
  inp.onchange = () => {
    const v = Number(inp.value);
    S.iqamaMin[inp.dataset.k] = Number.isFinite(v) && v >= 0 ? Math.min(90, Math.round(v)) : IQAMA_DEFAULT[inp.dataset.k];
    inp.value = S.iqamaMin[inp.dataset.k]; save(); scheduleNative(); renderIqama();
  };
});
$('#themeSel').onchange = e => { S.theme = THEMES.includes(e.target.value) ? e.target.value : DEFAULT_THEME; applyTheme(); save(); };
$('#shareTimesBtn').onclick = shareTodayTimes;
function askPerm() {
  const n = $('#notifyNote');
  if (!('Notification' in window)) { n.textContent = 'المتصفح لا يدعم التنبيهات. لو التطبيق مفتوح بيتم التنبيه داخليًا، ولو مقفول الاعتماد على تنبيهات النظام في نسخة أندرويد/آيفون.'; return; }
  return Notification.requestPermission().then(r => {
    n.textContent = r === 'granted'
      ? 'تم تفعيل التنبيهات. التنبيه بيتفحص كل ثانية والتطبيق أو التاب مفتوح؛ لو التطبيق مقفول تمامًا بيجي من جدولة النظام في نسخة أندرويد/آيفون، وممكن يتأخر لحد ما تفتح التطبيق على المتصفح.'
      : 'لم يتم السماح بالتنبيهات من إعدادات المتصفح.';
    if (r === 'granted') notify('نور', 'التنبيهات تعمل ✓');
  });
}
// الموقع: بنخزنه مقرَّب لخانتين عشريتين (حوالي كيلومتر) وبينتهي بعد 30 يوم، وفيه زر مسح
function saveGeo(pos) {
  const lat = Math.round(pos.coords.latitude * 100) / 100, lon = Math.round(pos.coords.longitude * 100) / 100;
  S.geo = { lat, lon, at: Date.now() };
  S.method = methodFor(lat, lon); S.methodAuto = true;
  refresh();
}
$('#geoBtn').onclick = () => {
  const n = $('#notifyNote');
  if (!navigator.geolocation) { n.textContent = 'المتصفح لا يدعم تحديد الموقع.'; return; }
  n.textContent = 'جارٍ تحديد موقعك…';
  navigator.geolocation.getCurrentPosition(p => { n.textContent = 'تم تحديد موقعك، والموقع محفوظ بدون دقة زائدة وينتهي بعد 30 يوم.'; saveGeo(p); },
    err => { n.textContent = err && err.code === 1 ? 'الموقع مرفوض. من إعدادات النظام: صلاحية الموقع للتطبيق أو للمتصفح، وبعدها جرّب تاني.' : 'تعذر تحديد الموقع. جرّب تاني أو اختار مدينتك من القائمة.'; },
    { timeout: 15000, maximumAge: 600000, enableHighAccuracy: false });
};
$('#geoClear').onclick = () => { S.geo = null; S.method = CITIES[S.city][4]; S.methodAuto = true; $('#notifyNote').textContent = 'تم مسح الموقع المحفوظ.'; refresh(); };
$('#compassBtn').onclick = async () => {
  try { if (DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch {}
  addEventListener('deviceorientationabsolute', o => { if (o.alpha != null) { heading = 360 - o.alpha; renderQibla(); } });
  addEventListener('deviceorientation', o => { if (o.webkitCompassHeading != null) { heading = o.webkitCompassHeading; renderQibla(); } });
};
// ---- تحديث التطبيق: نقرأ ملف النسخة الصغير من الموقع المنشور ونعرض شريط لو فيه أحدث
// نسخة version.json المحزومة جوه التطبيق بتبقى قديمة، فبنقرأ نسخة الموقع الأول (GitHub Pages بيسمح بـCORS)، وبعدها المحلي.
// الشريط بيظهر مرة واحدة لكل إصدار: لو المستخدم قفله مبيظهرش تاني لحد ما الإصدار يتغير.
// ولو النت واقف أو الملف مش موجود، بنسكت من غير أي رسالة للمستخدم.
const VERSION_URLS = ['https://el3mmeso.github.io/noor/version.json', 'version.json'];
const DOWNLOAD_PAGE = 'https://el3mmeso.github.io/noor/download.html'; // نفس صفحة التحميل المنشورة، مايتغيرش
const UPDATE_SEEN = 'updateSeen'; // مفتاح آخر إصدار المستخدم قفل تنبيهه
const appCode = () => { const n = Number(APP_VERSION_CODE); return Number.isFinite(n) ? n : 0; };
const pubCode = v => { const n = Number(v && v.versionCode); return Number.isFinite(n) ? n : 0; };
// مقارنة احتياطية بالإصدار النصي لو الملف مافيهوش versionCode
const cmpVer = (a, b) => {
  const A = String(a || '').split('.'), B = String(b || '').split('.');
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const x = Number(A[i] || 0) || 0, y = Number(B[i] || 0) || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
};
const isNewer = v => (pubCode(v) && appCode() ? pubCode(v) > appCode() : cmpVer(v && v.version, APP_VERSION) > 0);
const seenKey = v => (pubCode(v) ? 'c' + pubCode(v) : 'v' + String((v && v.version) || ''));
async function readVersionFile() {
  for (const base of VERSION_URLS) {
    try {
      const r = await fetch(base + (base.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
      if (!r || !r.ok) continue;
      const v = await r.json();
      if (v && (v.version || v.versionCode)) return v;
    } catch (_) { /* أوفلاين أو الملف مش موجود: نسكت ونكمل */ }
  }
  return null;
}
let updateInfo = null; // آخر ملف نسخة اتقرأ: فيه رابط الملف وبصمته
let updateBusy = false; // تنزيل شغال: مش بنبدأ تنزيل تاني فوقه
// نص الزر بيمشي مع خطوات التحديث: تنزيل، تطابق، جاهز، تثبيت
function updateBtnText(state, percent) {
  const btn = $('#updateBtn');
  if (!btn) return;
  btn.dataset.state = state || '';
  if (state === 'downloading') btn.textContent = percent > 0 ? T('update.downloading', { percent: String(percent) }) : T('update.downloadingNoSize');
  else if (state === 'verifying') btn.textContent = T('update.verifying');
  else if (state === 'ready') btn.textContent = T('update.ready');
  else if (state === 'installing') btn.textContent = T('update.installing');
  else if (state === 'permission') btn.textContent = T('update.permissionBtn');
  else btn.textContent = T('update.download');
}
function showUpdateBar(v, preview) {
  const bar = $('#updateBar'), txt = $('#updateTxt');
  if (!bar || !txt) return false;
  updateInfo = v || null;
  txt.textContent = T('update.available', { version: (v && v.version) || String(pubCode(v)) });
  bar.dataset.version = seenKey(v);
  if (preview) bar.dataset.preview = '1'; else delete bar.dataset.preview;
  if (!updateBusy) updateBtnText('');
  bar.hidden = false;
  return true;
}
async function checkUpdate(force) {
  const v = await readVersionFile();
  if (!v) return { state: 'offline' };
  if (!isNewer(v)) return { state: 'current', version: v.version };
  if (!force && store.get(UPDATE_SEEN, '') === seenKey(v)) return { state: 'dismissed', version: v.version };
  showUpdateBar(v);
  return { state: 'newer', version: v.version };
}
// صفحة التحميل بتتفتح في المتصفح الخارجي، مش جوه صفحة التطبيق
async function openDownloadPage() {
  try {
    const p = nativePlugins();
    if (p && p.NoorSystem && p.NoorSystem.openExternal) { await p.NoorSystem.openExternal({ url: DOWNLOAD_PAGE }); return; }
    if (p && p.Browser && p.Browser.open) { await p.Browser.open({ url: DOWNLOAD_PAGE }); return; }
    if (window.open && window.open(DOWNLOAD_PAGE, '_system')) return;
  } catch (_) { /* الإضافة رفضت: بنكمل بالطرق التانية */ }
  try { window.location.href = DOWNLOAD_PAGE; } catch (_) {}
}
// جوه التطبيق: بننزّل ملف الإصدار بنفسنا في كاش التطبيق، ونتحقق من بصمة SHA-256 اللي في ملف النسخة،
// وبعدها بنفتح شاشة تثبيت النظام على الملف. أي خطوة تفشل بترجع لصفحة التحميل في المتصفح زي الأول.
async function nativeUpdate() {
  const p = nativePlugins(), v = updateInfo;
  if (!p || !p.NoorUpdate || !v || !v.assetUrl || !v.sha256) return false;
  if (updateBusy) return true;
  updateBusy = true;
  const handles = [];
  try {
    const perm = await p.NoorUpdate.canInstall();
    if (!perm || perm.allowed !== true) {
      try { await p.NoorUpdate.openInstallSettings(); } catch (_) { /* الجهاز مش عنده الشاشة */ }
      updateBtnText('permission');
      toast(T('update.permission'));
      return true;
    }
    updateBtnText('downloading', 0);
    try {
      handles.push(await p.NoorUpdate.addListener('progress', d => updateBtnText('downloading', d && d.percent)));
      handles.push(await p.NoorUpdate.addListener('state', d => { if (d && d.state) updateBtnText(d.state); }));
      handles.push(await p.NoorUpdate.addListener('install', d => {
        if (!d) return;
        if (d.state === 'success') { updateBtnText(''); toast(T('update.installed')); }
        else if (d.state === 'failed') updateBtnText('');
      }));
    } catch (_) { /* من غير مستمعين بنكمل: الحالة بترجع من نتيجة التنزيل */ }
    const r = await p.NoorUpdate.download({ url: v.assetUrl, sha256: v.sha256, version: v.version });
    if (!r || r.state !== 'ready') throw new Error('not ready');
    updateBtnText('ready');
    await p.NoorUpdate.install({ version: v.version });
    updateBtnText('installing');
    return true;
  } catch (_) {
    updateBtnText('');
    toast(T('update.failed'), true);
    await openDownloadPage();
    return true;
  } finally {
    updateBusy = false;
    for (const h of handles) { try { if (h && h.remove) await h.remove(); } catch (_) {} }
  }
}
$('#updateBtn').onclick = async e => {
  e.preventDefault();
  if (await nativeUpdate()) return;
  openDownloadPage();
};
$('#updateClose').onclick = () => {
  const bar = $('#updateBar');
  if (bar && bar.dataset.version && bar.dataset.preview !== '1') store.set(UPDATE_SEEN, bar.dataset.version);
  if (bar) bar.hidden = true;
};
// إعادة الفحص لما التطبيق يرجع للمقدمة، مش أول فتحة بس (من غير إزعاج: المقفول بيفضل مقفول)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (!updateBusy) updateBtnText('');
  checkUpdate();
});
// الفوتر بيعرض نسخة التطبيق نفسه (APP_VERSION)، وملف version.json بيحرّك تنبيه التحديث بس
$('#verLine').textContent = 'الإصدار ' + APP_VERSION;
// معاينة شكل التنبيه للمراجعة: خمس نقرات على سطر الإصدار في الفوتر، ومش بتقفل إصدار حقيقي
(() => {
  const el = $('#verLine');
  if (!el) return;
  let taps = 0, t = null;
  el.addEventListener('click', () => {
    taps++; clearTimeout(t); t = setTimeout(() => { taps = 0; }, 1500);
    if (taps < 5) return;
    taps = 0;
    showUpdateBar({ version: String(APP_VERSION).replace(/(\d+)$/, m => String(Number(m) + 1)), versionCode: appCode() + 1 }, true);
  });
})();
// ---- تنبيهات النظام في تطبيق أندرويد/آيفون (تعمل والتطبيق مغلق)
const isNativeApp = () => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const nativePlugins = () => (isNativeApp() && Capacitor.Plugins) || null;
// أندرويد بيجمّد صوت القناة أول ما تتعمل ومش بيسمح بتغييره بعد كده،
// فكل اختيار صوت ليه قناته، والقناة القديمة اللي اتجمّدت على قيمة مش موجودة بتتحذف.
const LEGACY_CHANNEL = 'noor-prayer';
const CHANNELS = ['noor-prayer-tone', 'noor-prayer-adhan1', 'noor-prayer-adhan2', 'noor-prayer-adhan3', 'noor-prayer-adhan4'];
const RAW_SOUND = ['noor_tone', 'adhan1', 'adhan2', 'adhan3', 'adhan4']; // نفس ترتيب ADHANS، والملفات في res/raw
const SOON_CHANNEL = 'noor-prayer-soon'; // تنبيه قبل الأذان: أهمية 3 (من غير هيدز-أب) وصوت قصير
const IQAMA_CHANNEL = 'noor-iqama'; // عدّاد الإقامة: قناة لوحدها بصوت نغمة قصيرة
// تذكير الأذكار كان بياخد قناة الصلاة، فذكر الصباح كان بيشتغل بصوت أذان كامل. قناة لوحده بنغمة قصيرة.
const ADHKAR_CHANNEL = 'noor-adhkar';
const ALERT_SOUND = 'noor_tone';
const TEST_ID = 999; // تنبيه التجربة، مش جزء من الجدول فمش بيتلغى مع إعادة المطابقة
const adhanIndex = () => { const i = ADHANS.findIndex(a => a[0] === (S.adhan || '')); return i > 0 ? i : 0; };
// صوت الأذان مقفول = نغمة قصيرة، مش أذان
const channelFor = () => { const i = S.sound ? adhanIndex() : 0; return { id: CHANNELS[i], sound: RAW_SOUND[i] }; };
// معرّف ثابت لكل خانة: يوم × 12 + خانة، فإعادة المطابقة بتعرف التنبيه نفسه مهما اتغيّر ترتيبه
// الخانات: ١-٥ الصلوات، ٦-١٠ ما قبل الأذان، ١١-١٢ الأذكار، ١٣-١٧ الإقامة (خانة لكل صلاة)
// أفق الجدولة: أندرويد ماعندوش حد لعدد التنبيهات المجدولة، وآيفون بيحتفظ بـ64 بس.
// أفق ٣٠ يوم (لحد ١٧ تنبيه في اليوم) بيتقص عند ٦٤ على آيفون والباقي بيضيع من غير ما حد يعرف،
// فبنقص الأفق على آيفون لـ٣ أيام (٥١ تنبيه كحد أقصى) ونسيبه ٣٠ يوم على أندرويد.
const DAYS = 30, DAYS_IOS = 3, SLOTS = 18;
const isIOS = () => !!(window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform() === 'ios');
const horizonDays = () => (isIOS() ? DAYS_IOS : DAYS);
const PRAYER_SLOT = { fajr: 1, dhuhr: 2, asr: 3, maghrib: 4, isha: 5 };
const IQAMA_SLOT_BASE = 12; // ١٢ + رقم الصلاة (١-٥) = ١٣-١٧
const nid = (d, slot) => d * SLOTS + slot;
function renderSchedInfo(kind, text) {
  const el = $('#schedInfo'); if (!el) return;
  el.className = 'note' + (kind === 'warn' ? ' warn' : '');
  el.textContent = text || ''; el.hidden = !text;
}
let legacyChannelChecked = false;
async function ensureChannels(LN) {
  const ch = channelFor();
  const make = async (id, name, importance, sound, desc) => {
    try { if (LN.createChannel) await LN.createChannel({ id, name, description: desc, importance, visibility: 1, vibration: true, sound }); } catch (e) { console.warn('channel', e); }
  };
  await make(ch.id, 'مواقيت الصلاة', 5, ch.sound, 'تنبيه دخول وقت الصلاة');
  await make(SOON_CHANNEL, 'تنبيه قبل الأذان', 3, 'noor_tone', 'تنبيه قبل وقت الصلاة بدقايق');
  if (S.iqama) await make(IQAMA_CHANNEL, 'عدّاد الإقامة', 4, ALERT_SOUND, 'تنبيه عند انتهاء وقت الإقامة بعد الأذان');
  else if (LN.deleteChannel) { try { await LN.deleteChannel({ id: IQAMA_CHANNEL }); } catch (_) {} }
  if (S.adhkarRem) await make(ADHKAR_CHANNEL, 'تذكير الأذكار', 3, ALERT_SOUND, 'تنبيه بأذكار الصباح والمساء');
  if (LN.deleteChannel) {
    const prev = store.get('channel', null), kill = [];
    if (!legacyChannelChecked) { kill.push(LEGACY_CHANNEL); legacyChannelChecked = true; } // محاولة واحدة كل تشغيل
    if (prev && prev !== ch.id) kill.push(prev);
    for (const id of kill) { try { await LN.deleteChannel({ id }); } catch (_) {} }
  }
  store.set('channel', ch.id);
  return ch;
}
async function checkExactAlarms(LN) {
  if (!LN.checkExactNotificationSetting) return true;
  try {
    const r = await LN.checkExactNotificationSetting(), ok = r.exact_alarm === 'granted';
    const b = $('#exactBtn'); if (b) b.hidden = ok;
    return ok;
  } catch (_) { return true; }
}
const fmtWhen = v => { try { return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }).format(new Date(v)); } catch (_) { return ''; } };
const fmtDay = v => { try { return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }).format(new Date(v)); } catch (_) { return ''; } };

// كل التنبيهات المطلوبة دلوقتي، بمعرّفات ثابتة
function wantedList(now) {
  const ch = channelFor(), list = [], today = cityDate(place().tz, now);
  for (let d = 0; d < horizonDays(); d++) {
    const day = addDays(today, d), { t, p } = timesFor(day);
    for (const k of PRAYERS) {
      const slot = PRAYER_SLOT[k];
      const at = toInstant(day, t[k], p.tz);
      if (isNaN(at) || at <= now) continue;
      if (S.notify) list.push({ id: nid(d, slot), kind: 'prayer', name: NAMES[k], title: 'حان الآن وقت صلاة ' + NAMES[k], body: 'حيّ على الصلاة · ' + place().name, channelId: ch.id, sound: ch.sound, schedule: { at, allowWhileIdle: true } });
      // تنبيه قبل الأذان: أهمية أقل، وبيتقفل لوحده مع التنبيه اللي بعده (autoCancel)
      if (S.preAdhan) {
        const pre = new Date(at.getTime() - Math.max(1, S.preAdhanLead) * 60000);
        if (pre > now) list.push({ id: nid(d, 5 + slot), kind: 'soon', name: NAMES[k], title: 'قرب وقت صلاة ' + NAMES[k], body: 'فاضل ' + S.preAdhanLead + ' دقيقة · ' + place().name, channelId: SOON_CHANNEL, sound: 'noor_tone', autoCancel: true, schedule: { at: pre, allowWhileIdle: true } });
      }
    }
    // تنبيه الإقامة: لحظة الأذان + الدقايق المختارة لكل صلاة، بنفس معرّفات اليوم/الخانة
    if (S.iqama) for (const k of PRAYERS) {
      const slot = PRAYER_SLOT[k];
      const mins = iqamaMinutes(k), at = new Date(toInstant(day, t[k], p.tz).getTime() + mins * 60000);
      if (isNaN(at) || at <= now) continue;
      list.push({ id: nid(d, IQAMA_SLOT_BASE + slot), kind: 'iqama', name: 'إقامة ' + NAMES[k], title: T('iqama.title', { minutes: mins }), body: T('iqama.body', { prayer: NAMES[k], city: place().name }), channelId: IQAMA_CHANNEL, sound: ALERT_SOUND, schedule: { at, allowWhileIdle: true } });
    }
    if (S.adhkarRem) for (const [slot, nm, hour] of [[11, 'أذكار الصباح', t.fajr + 0.5], [12, 'أذكار المساء', t.asr + 1]]) {
      const at = toInstant(day, hour, p.tz); if (isNaN(at) || at <= now) continue;
      list.push({ id: nid(d, slot), kind: 'adhkar', name: nm, title: 'وقت ' + nm, body: 'لا تنسَ وردك من ' + nm, channelId: ADHKAR_CHANNEL, sound: ALERT_SOUND, schedule: { at, allowWhileIdle: true } });
    }
  }
  return list.sort((a, b) => a.schedule.at - b.schedule.at);
}

// مطابقة: نضيف اللي ناقص أو اتغير، ونلغي اللي مش مطلوب. نفس المعرّف بيستبدل المنبه القديم،
// فلو التطبيق اتقفل في أي لحظة مفيش تكرار ومفيش فجوة.
async function reconcile(LN, wanted) {
  const pending = (await LN.getPending()).notifications || [];
  const have = new Map();
  for (const n of pending) {
    const at = n.schedule && n.schedule.at ? new Date(n.schedule.at).getTime() : 0;
    have.set(n.id, { at, channelId: n.channelId });
  }
  const want = new Map(wanted.map(n => [n.id, n]));
  const add = [];
  for (const [id, n] of want) {
    const h = have.get(id), at = new Date(n.schedule.at).getTime();
    if (!h || Math.abs(h.at - at) > 1000 || (h.channelId || '') !== n.channelId) add.push(n);
  }
  const drop = pending.filter(n => n.id !== TEST_ID && !want.has(n.id));
  if (add.length) await LN.schedule({ notifications: add });
  if (drop.length) await LN.cancel({ notifications: drop.map(n => ({ id: n.id })) });
  return { added: add.length, dropped: drop.length };
}

async function showSchedState(LN, wanted) {
  const exact = await checkExactAlarms(LN);
  let perm = null, pending = [];
  try { perm = await LN.checkPermissions(); } catch (_) {}
  try { pending = (await LN.getPending()).notifications || []; } catch (_) {}
  const now = Date.now();
  const next = (wanted || []).filter(n => new Date(n.schedule.at).getTime() > now)[0];
  const lines = [];
  let warn = false;
  if (next) lines.push('التنبيه الجاي: ' + next.name + ' ' + fmtWhen(next.schedule.at) + (fmtDay(next.schedule.at) !== fmtDay(now) ? ' · ' + fmtDay(next.schedule.at) : ''));
  if (perm && perm.display !== 'granted') { warn = true; lines.push('الإشعارات: مرفوضة من إعدادات الجهاز'); }
  else if (perm) lines.push('الإشعارات: مسموحة');
  if (!exact) { warn = true; lines.push('التنبيهات الدقيقة: مش مسموحة، فالتنبيه ممكن يتأخر'); }
  else lines.push('التنبيهات الدقيقة: مسموحة');
  if (!pending.length) { warn = true; lines.push('مفيش أي تنبيه مجدول على الجهاز'); }
  else lines.push('مجدول على الجهاز: ' + pending.length + ' تنبيه');
  renderSchedInfo(warn ? 'warn' : '', lines.join(' · '));
}

async function scheduleNative() {
  const P = nativePlugins(); const LN = P && P.LocalNotifications;
  if (!LN) return; // على المتصفح مفيش جدولة نظام
  try {
    if (!S.notify && !S.adhkarRem && !S.iqama && !S.preAdhan) {
      const pending = (await LN.getPending()).notifications || [];
      const drop = pending.filter(n => n.id !== TEST_ID);
      if (drop.length) await LN.cancel({ notifications: drop.map(n => ({ id: n.id })) });
      renderSchedInfo('', 'التنبيهات مقفولة، مفيش تنبيهات مجدولة.');
      return;
    }
    let perm = await LN.checkPermissions(); if (perm.display !== 'granted') perm = await LN.requestPermissions();
    if (perm.display !== 'granted') { renderSchedInfo('warn', 'إشعارات نور مرفوضة من إعدادات الجهاز، فمفيش تنبيه هيوصل.'); return; }
    await ensureChannels(LN);
    const wanted = wantedList(new Date());
    if (!wanted.length) { renderSchedInfo('warn', 'مفيش تنبيهات جاهزة للجدولة.'); return; }
    await reconcile(LN, wanted);
    await showSchedState(LN, wanted);
  } catch (e) { console.warn('native schedule', e); renderSchedInfo('warn', 'الجدولة فشلت: ' + ((e && e.message) || e)); }
}

// تنبيه تجربة بعد دقيقة، عشان يتأكد والتطبيق مقفول والشاشة مقفولة
async function testNotification() {
  const P = nativePlugins(); const LN = P && P.LocalNotifications;
  if (!LN) return;
  try {
    const ch = channelFor();
    const at = new Date(Date.now() + 60000);
    await LN.schedule({ notifications: [{ id: TEST_ID, title: 'تجربة تنبيه نور', body: 'لو التنبيه ده وصلك والتطبيق مقفول، الجدولة شغالة', channelId: ch.id, sound: ch.sound, schedule: { at, allowWhileIdle: true } }] });
    renderSchedInfo('', 'التنبيه التجريبي اتجدول بعد دقيقة. اقفل الشاشة وسيبه.');
  } catch (e) { renderSchedInfo('warn', 'التنبيه التجريبي فشل: ' + ((e && e.message) || e)); }
}

const exBtn = $('#exactBtn');
if (exBtn) exBtn.onclick = async () => {
  const P = nativePlugins(); const LN = P && P.LocalNotifications;
  if (LN && LN.changeExactNotificationSetting) { try { await LN.changeExactNotificationSetting(); } catch (_) {} }
  scheduleNative();
};
const testBtn = $('#testBtn');
if (testBtn) { testBtn.onclick = testNotification; testBtn.hidden = !isNativeApp(); }
const batBtn = $('#batteryBtn');
if (batBtn) {
  batBtn.onclick = async () => {
    const P = nativePlugins(); const NS = P && P.NoorSystem;
    if (NS && NS.openBatterySettings) { try { await NS.openBatterySettings(); } catch (_) {} }
  };
  batBtn.hidden = !(nativePlugins() && nativePlugins().NoorSystem); // أندرويد بس، الإضافة مش موجودة على iOS
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const P = nativePlugins(); const LN = P && P.LocalNotifications;
  if (LN && (S.notify || S.adhkarRem)) showSchedState(LN);
});
// ---- ويدجت الشاشة الرئيسية (أندرويد): بنبعت جدول المواقيت للتطبيق الأصلي،
// والويدجت بيقرأه ويحدّث نفسه من غير ما التطبيق يتفتح. مفيش أي إرسال لأي سيرفر.
const WIDGET_DAYS = 7;
function widgetPayload() {
  const now = new Date(), items = [], today = cityDate(place().tz, now);
  for (let d = 0; d < WIDGET_DAYS; d++) {
    const day = addDays(today, d), { t, p } = timesFor(day);
    for (const k of PRAYERS) {
      const at = toInstant(day, t[k], p.tz);
      if (isNaN(at) || at.getTime() <= now.getTime()) continue;
      items.push({ k, name: NAMES[k], at: at.getTime(), label: Prayer.fmt(t[k], S.h12) });
    }
  }
  items.sort((a, b) => a.at - b.at);
  return { city: place().name, items, days: WIDGET_DAYS, updatedAt: Date.now() };
}
window.noorWidgetPayload = widgetPayload; // للاختبار ولأي استخدام خارجي
async function updateWidget() {
  const P = nativePlugins(), W = P && P.NoorWidget;
  if (!W || !W.setSchedule) return;
  try { await W.setSchedule({ json: JSON.stringify(widgetPayload()) }); }
  catch (e) { console.warn('widget', e); }
}
const _refresh = refresh; refresh = function () { _refresh(); scheduleNative(); updateWidget(); };

// في التطبيق الأصلي الملفات محلية أصلًا، والـSW بيسيب نسخة قديمة من app.js بعد التحديث
if (!isNativeApp() && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then(reg => { reg.update().catch(() => {}); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); }); })
    .catch(() => {});
}
initSettings(); applyTheme(); renderDates(); renderTimes(); renderAdhkar(); renderTasbeeh(); renderQibla(); routeFromHash();
window._init = true;
setInterval(() => { tick(); checkAlerts(); }, 1000);
scheduleNative(); checkUpdate(); updateWidget();

// زر «التحقق من وجود تحديث» في الإعدادات: جوه التطبيق الأصلي بس
(() => {
  const b = $('#updateCheckBtn');
  if (!b || !isNativeApp()) return;
  b.hidden = false;
  b.onclick = async () => {
    b.disabled = true;
    const r = await checkUpdate(true);
    b.disabled = false;
    if (r.state === 'current') toast(T('update.current', { version: APP_VERSION }));
    else if (r.state === 'offline') toast(T('update.offline'));
  };
})();

$('#about').innerHTML = `<b>نور</b> · حقوق النشر © 2026 el3mm_mesoo · مرخّص بموجب GPL-3.0-only · <a href="https://www.instagram.com/el3mm_mesoo/" rel="noopener">Instagram @el3mm_mesoo</a><br>
<b>صدقة جارية</b> على جميع موتى المسلمين. اللهم اغفر لهم وارحمهم واجعل هذا العمل في ميزان حسناتهم. لا تنساهم في دعواتك.<br>
<div class="notice"><b>تنبيه:</b> النصوص الدينية (القرآن والتفسير والأذكار وعزوها ودرجاتها) رُوجعت مقابل مصادر مرجعية، ولم تخضع بعد لمراجعة نهائية من عالم شرعي. مفتوح للمراجعة: عزو آية الكرسي (صباحًا ومساءً وبعد الصلاة)، وألفاظ تسجيلات الأذان.</div>
<a href="download.html">تحميل التطبيق ومتجر F-Droid</a> · <a href="privacy.html">سياسة الخصوصية</a> · <a href="changelog.html">ما الجديد</a><br><small>مصادر: الأوقات بزوايا الهيئة المصرية العامة للمساحة (كما تعتمدها دار الإفتاء المصرية) وأم القرى لمكة والسعودية · نص المصحف: رواية حفص برسم عثماني، المصدر: <a href="https://tanzil.net">Tanzil Project (tanzil.net)</a> عبر alquran.cloud، وطُوبق مع Quran.com · التفاسير: الميسر (مجمع الملك فهد) والجلالين والوسيط لطنطاوي · التلاوة: everyayah.com · الأذان: ويكيميديا كومنز (انظر <a href="https://github.com/El3mMeso/noor/blob/main/CREDITS.md" rel="noopener">ملف CREDITS</a>) · الأذكار: حصن المسلم مع العزو لكل ذكر.</small>`;
