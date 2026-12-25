// إصدار التطبيق: يُحدَّث مع كل إصدار (انظر RELEASE.md) ويُقارَن بملف version.json على الموقع
const APP_VERSION = '1.1.0', APP_VERSION_CODE = 3;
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
const ADHANS = [['', 'نغمة قصيرة (بدون أذان)'], ['audio/adhan1.mp3', 'المؤذن ١'], ['audio/adhan2.mp3', 'المؤذن ٢'], ['audio/adhan3.mp3', 'المؤذن ٣ (أذان قصير)'], ['audio/adhan4.mp3', 'المؤذن ٤']];
const S = Object.assign({ adhan: 'audio/adhan3.mp3', city: 0, geo: null, method: 'egypt', methodAuto: true, hanafi: false, h12: true, notify: false, sound: false, adhkarRem: false },
  store.get('settings', {}));
const save = () => store.set('settings', S);
const GEO_TTL = 30 * 24 * 3600 * 1000; // الموقع المحفوظ ينتهي بعد 30 يوم

// طريقة الحساب الافتراضية حسب المكان
function methodFor(lat, lon) {
  if (lat > 22 && lat < 32 && lon > 24 && lon < 37) return 'egypt';
  if (lat > 15 && lat < 33 && lon > 34 && lon < 56) return 'makkah';
  if (lat > 22 && lat < 27 && lon > 51 && lon < 57) return 'dubai';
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
function timesFor(date) {
  const p = place(), tz = tzOffset(p.tz, date);
  return { p, tz, t: Prayer.compute(date, p.lat, p.lon, tz, { method: S.method, hanafi: S.hanafi }) };
}
// يحول وقتًا عشريًا في منطقة المدينة إلى لحظة مطلقة (Date)
function toInstant(date, hour, tz) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + (hour - tz) * 36e5);
}
const ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const PRAYERS = ORDER.filter(k => k !== 'sunrise'); // الشروق مش صلاة ومش داخل العد التنازلي
function schedule(now) {
  const out = [];
  for (const off of [-1, 0, 1]) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off);
    const { t, tz } = timesFor(d);
    for (const k of PRAYERS) { const at = toInstant(d, t[k], tz); if (!isNaN(at)) out.push({ k, at }); }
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
  const now = new Date(), next = schedule(now).find(x => x.at > now);
  if (!next) return;
  let s = Math.floor((next.at - now) / 1000);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
  $('#nextName').textContent = NAMES[next.k];
  $('#countdown').textContent = [h, m, sec].map(n => String(n).padStart(2, '0')).join(':');
  document.querySelectorAll('#times li').forEach(li => li.classList.toggle('next', li.dataset.k === next.k));
  if (next.k !== window._lastNext) { window._lastNext = next.k; if (window._init) renderTimes(); }
}
function renderDates() {
  const d = new Date();
  $('#hijri').textContent = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
  $('#greg').textContent = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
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
    return `<div class="dhikr ${left === 0 ? 'done' : ''}"><div class="tx">${it.t}</div><div class="src">${it.w ? "<b class=\"weak\">فيه خلاف في ثبوته</b> " : ""}${it.s}</div>
      <div class="ctl"><span>التكرار: ${it.n}</span><button class="cnt" data-i="${i}">${left === 0 ? '✓ تم' : 'المتبقي ' + left}</button></div></div>`;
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
function playAdhan() { if (!S.adhan) return beep(); stopAdhan(); adhanAudio = new Audio(S.adhan); adhanAudio.play().catch(() => beep()); }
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
  if (S.adhkarRem) {
    const { t, tz } = timesFor(now);
    const pts = [['morning', toInstant(now, t.fajr, tz).getTime() + 30 * 60e3, 'أذكار الصباح'], ['evening', toInstant(now, t.asr, tz).getTime() + 60 * 60e3, 'أذكار المساء']];
    for (const [c, at, nm] of pts) { const id = c + todayKey(); if (now >= at && now - at < 90e3 && !fired.has(id)) { fired.add(id); notify('وقت ' + nm, 'لا تنسَ وردك من ' + nm); } }
  }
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
  if (ab) { const p = progress(), k = cat + ab.dataset.i, it = ADHKAR[cat].items[ab.dataset.i]; p[k] = Math.min(it.n, (p[k] || 0) + 1); store.set('adhkarProgress', p); renderAdhkar(); }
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
$('#adhkarChk').onchange = e => { S.adhkarRem = e.target.checked; save(); if (e.target.checked) askPerm(); scheduleNative(); };
$('#notifyChk').onchange = async e => { S.notify = e.target.checked; save(); if (S.notify) await askPerm(); scheduleNative(); };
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
// ---- تحديث التطبيق: نقرأ نسخة الموقع الصغيرة ونعرض شريط لو فيه أحدث
// داخل التطبيق الصفحات محزومة محليًا، فملف version.json المحلي بيبقى نسخة قديمة؛
// عشان كدا بنقرأ نسخة الموقع المنشور الأول (GitHub Pages بيسمح بـCORS)، وبعدها المحلي.
const VERSION_URLS = ['https://el3mmeso.github.io/noor/version.json', 'version.json'];
async function checkUpdate() {
  for (const url of VERSION_URLS) {
    try {
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) continue;
      const v = await r.json();
      if (v.version) $('#verLine').textContent = 'الإصدار ' + v.version;
      if (Number(v.versionCode) > APP_VERSION_CODE) {
        $('#updateTxt').textContent = 'فيه نسخة جديدة ' + v.version + ' من نور';
        $('#updateBtn').href = v.downloadPage || 'https://el3mmeso.github.io/noor/download.html';
        $('#updateBar').hidden = false;
        return;
      }
      return;
    } catch (_) { /* جرّب المصدر التالي */ }
  }
}
$('#updateClose').onclick = () => { $('#updateBar').hidden = true; };
// ---- تنبيهات النظام في تطبيق أندرويد/آيفون (تعمل والتطبيق مغلق)
const nativePlugins = () => (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform() && Capacitor.Plugins) || null;
const channelSound = () => {
  const f = (S.adhan || '').replace(/^audio\//, '');
  return S.sound && f ? f : 'default';
};
async function ensureChannel(LN) {
  if (!LN.createChannel) return;
  try {
    await LN.createChannel({ id: 'noor-prayer', name: 'مواقيت الصلاة', description: 'تنبيه دخول وقت الصلاة وأذكار الصباح والمساء', importance: 5, visibility: 1, vibration: true, sound: channelSound() });
  } catch (e) { console.warn('channel', e); }
}
async function scheduleNative() {
  const P = nativePlugins(); const LN = P && P.LocalNotifications;
  if (!LN) return;
  try {
    await LN.cancel({ notifications: (await LN.getPending()).notifications });
    if (!S.notify && !S.adhkarRem) return;
    let perm = await LN.checkPermissions(); if (perm.display !== 'granted') perm = await LN.requestPermissions(); if (perm.display !== 'granted') return;
    await ensureChannel(LN);
    const now = new Date(), list = []; let id = 1;
    const DAYS = 30; // أندرويد وiOS بيقبلوا لحد 500 تنبيه مجدول: 30 يوم × 5 صلوات + تذكيرات الأذكار
    for (let d = 0; d < DAYS; d++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d), { t, tz } = timesFor(day);
      if (S.notify) for (const k of PRAYERS) {
        const at = toInstant(day, t[k], tz); if (isNaN(at) || at <= now) continue;
        list.push({ id: id++, title: 'حان الآن وقت صلاة ' + NAMES[k], body: 'حيّ على الصلاة · ' + place().name, channelId: 'noor-prayer', schedule: { at, allowWhileIdle: true } });
      }
      if (S.adhkarRem) for (const [nm, hour] of [['أذكار الصباح', t.fajr + 0.5], ['أذكار المساء', t.asr + 1]]) {
        const at = toInstant(day, hour, tz); if (isNaN(at) || at <= now) continue;
        list.push({ id: id++, title: 'وقت ' + nm, body: 'لا تنسَ وردك من ' + nm, channelId: 'noor-prayer', schedule: { at, allowWhileIdle: true } });
      }
    }
    await LN.schedule({ notifications: list.slice(0, 400) });
  } catch (e) { console.warn('native schedule', e); }
}
const _refresh = refresh; refresh = function () { _refresh(); scheduleNative(); };

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then(reg => { reg.update().catch(() => {}); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); }); })
    .catch(() => {});
}
initSettings(); renderDates(); renderTimes(); renderAdhkar(); renderTasbeeh(); renderQibla(); routeFromHash();
window._init = true;
setInterval(() => { tick(); checkAlerts(); }, 1000);
scheduleNative(); checkUpdate();

$('#about').innerHTML = `<b>نور</b> · حقوق النشر © 2026 el3mm_mesoo · مرخّص بموجب GPL-3.0-only · <a href="https://www.instagram.com/el3mm_mesoo/" rel="noopener">Instagram @el3mm_mesoo</a><br>
<b>صدقة جارية</b> على جميع موتى المسلمين. اللهم اغفر لهم وارحمهم واجعل هذا العمل في ميزان حسناتهم. لا تنساهم في دعواتك.<br>
<div class="notice"><b>تنبيه:</b> النصوص الدينية (القرآن والتفسير والأذكار وعزوها ودرجاتها) رُوجعت مقابل مصادر مرجعية، ولم تخضع بعد لمراجعة نهائية من عالم شرعي. مفتوح للمراجعة: عزو آية الكرسي (صباحًا ومساءً وبعد الصلاة)، وألفاظ تسجيلات الأذان.</div>
<a href="download.html">تحميل التطبيق ومتجر F-Droid</a> · <a href="privacy.html">سياسة الخصوصية</a> · <a href="changelog.html">ما الجديد</a><br><small>مصادر: الأوقات بزوايا الهيئة المصرية العامة للمساحة (كما تعتمدها دار الإفتاء المصرية) وأم القرى لمكة والسعودية · نص المصحف: رواية حفص برسم عثماني، المصدر: <a href="https://tanzil.net">Tanzil Project (tanzil.net)</a> عبر alquran.cloud، وطُوبق مع Quran.com · التفاسير: الميسر (مجمع الملك فهد) والجلالين والوسيط لطنطاوي · التلاوة: everyayah.com · الأذان: ويكيميديا كومنز (انظر ملف CREDITS) · الأذكار: حصن المسلم مع العزو لكل ذكر.</small>`;
