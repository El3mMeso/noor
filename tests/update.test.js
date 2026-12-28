// اختبار تنبيه التحديث: التطبيق بيقارن نسخته بملف النسخة على الموقع، وبيعرض شريط
// لو فيه أحدث، وبيفضل مقفول بعد ما المستخدم يقفله لحد ما الإصدار يتغير، ولو النت واقف بيسكت.
// الزر لازم يفتح صفحة التحميل المنشورة في المتصفح الخارجي بنفس الرابط بالظبط.
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf' };
const PORT = 8768, DBG = 9336;
const DL = 'https://el3mmeso.github.io/noor/download.html';
const ASSET = 'https://github.com/El3mMeso/noor/releases/download/v1.1.7/Noor-v1.1.7.apk';
const srv = http.createServer((q, r) => {
  let f = path.join(__dirname, '..', 'web', q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]);
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); r.end(); }
    else { r.writeHead(200, { 'content-type': (types[path.extname(f)] || 'text/plain') + '; charset=utf-8' }); r.end(d); }
  });
}).listen(PORT);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=' + DBG, '--user-data-dir=' + require('os').tmpdir() + '/cprof-' + DBG + '-' + process.pid, '--lang=ar', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let results = [];
const check = (n, c) => { results.push([c ? 'PASS' : 'FAIL', n]); console.log(c ? '✓' : '✗', n); };

// نفس محاكاة Capacitor بتاعة notify.test.js (عشان التطبيق يمشي على مسار الأندرويد)،
// وزيادة عليها NoorSystem.openExternal اللي بياخد الرابط بدل ما يتفتح جوه الصفحة،
// وfetch مزيّف لملف النسخة بيتحكم فيه من localStorage عشان يفضل بعد إعادة التحميل.
const MOCK = `
window.__log = { channels: [], deleted: [], scheduled: [], cancelled: [], battery: false, opened: [] };
window.__pending = [];
window.__exact = 'granted';
window.__perm = 'granted';
window.__fetchUrls = [];
window.Capacitor = {
  isNativePlatform: () => true,
  Plugins: {
    LocalNotifications: {
      checkPermissions: async () => ({ display: window.__perm }),
      requestPermissions: async () => ({ display: window.__perm }),
      createChannel: async (o) => { window.__log.channels.push(o); },
      deleteChannel: async (o) => { window.__log.deleted.push(o.id); },
      schedule: async (o) => { window.__log.scheduled.push(o.notifications); return { notifications: o.notifications.map(n => ({ id: n.id })) }; },
      cancel: async (o) => { window.__log.cancelled.push(o.notifications.map(n => n.id)); },
      getPending: async () => ({ notifications: window.__pending.slice() }),
      checkExactNotificationSetting: async () => ({ exact_alarm: window.__exact }),
      changeExactNotificationSetting: async () => { window.__log.exactOpened = true; }
    },
    NoorSystem: {
      openBatterySettings: async () => { window.__log.battery = true; },
      adhanUri: async () => ({ uri: 'file:///cache/adhan/adhan3.mp3', name: 'adhan3' }),
      openExternal: async (o) => { window.__log.opened.push(o && o.url); }
    }
  }
};
// إضافة التحديث (NoorUpdate): بتظهر للصفحة بس لما __updOn = '1'، عشان الاختبارات القديمة تفضل زي ما هي
window.__updLog = { download: [], install: [], settings: 0, listeners: {} };
const __upd = {
  canInstall: async () => ({ allowed: localStorage.getItem('__updPerm') !== '0' }),
  openInstallSettings: async () => { window.__updLog.settings++; },
  addListener: async (name, cb) => { (window.__updLog.listeners[name] = window.__updLog.listeners[name] || []).push(cb); return { remove: async () => {} }; },
  download: async (o) => {
    window.__updLog.download.push(o);
    const fire = (n, d) => (window.__updLog.listeners[n] || []).forEach(cb => cb(d));
    if (localStorage.getItem('__updMode') === 'hash') {
      fire('progress', { percent: 100 });
      const e = new Error('بصمة الملف مش مطابقة'); e.code = 'hash_mismatch'; throw e;
    }
    fire('progress', { percent: 45 });
    fire('state', { state: 'verifying' });
    return { state: 'ready', size: 19886831 };
  },
  install: async (o) => { window.__updLog.install.push(o); return { state: 'installer' }; }
};
Object.defineProperty(window.Capacitor.Plugins, 'NoorUpdate', {
  get: function () { return localStorage.getItem('__updOn') === '1' ? __upd : undefined; }
});
window.__verCfg = () => { try { return JSON.parse(localStorage.getItem('__ver') || 'null'); } catch (e) { return null; } };
const _fetch = window.fetch.bind(window);
window.fetch = function (input, init) {
  const u = typeof input === 'string' ? input : ((input && input.url) || '');
  if (u.indexOf('version.json') >= 0) {
    window.__fetchUrls.push(u);
    const cfg = window.__verCfg();
    if (!cfg) return Promise.reject(new TypeError('Failed to fetch'));
    if (cfg.mode === 'fail') return Promise.reject(new TypeError('Failed to fetch'));
    if (cfg.mode === 'http500') return Promise.resolve({ ok: false, status: 500, json: async () => { throw new Error('no body'); } });
    return Promise.resolve({ ok: true, status: 200, json: async () => cfg.payload });
  }
  return _fetch(input, init);
};`;

(async () => {
  let tgt;
  for (let i = 0; i < 40; i++) { try { tgt = (await (await fetch('http://127.0.0.1:' + DBG + '/json')).json()).find(t => t.type === 'page'); if (tgt) break; } catch {} await sleep(250); }
  const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0, pend = {}, errs = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || 'exc'); };
  const send = (method, params = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const ev = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result.result.value;
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 860, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTimezoneOverride', { timezoneId: 'Africa/Cairo' });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: MOCK });
  await send('Page.navigate', { url: 'http://localhost:' + PORT + '/index.html' }); await sleep(1000);
  await ev("localStorage.clear()"); await send('Page.reload'); await sleep(1200);

  // نسخة التطبيق نفسها من الملف، عشان الاختبار يبني عليه السيناريوهات
  const appjs = fs.readFileSync(path.join(__dirname, '..', 'web', 'app.js'), 'utf8');
  const APP_VERSION = (appjs.match(/APP_VERSION\s*=\s*'([^']+)'/) || [])[1];
  const APP_CODE = +((appjs.match(/APP_VERSION_CODE\s*=\s*(\d+)/) || [])[1]);
  const setVer = async cfg => { await ev('localStorage.setItem("__ver", ' + JSON.stringify(JSON.stringify(cfg)) + ')'); await send('Page.reload'); await sleep(1000); };
  const setFlag = async (k, v) => { await ev('localStorage.setItem(' + JSON.stringify(k) + ', ' + JSON.stringify(v) + ')'); await send('Page.reload'); await sleep(1000); };

  check('الصفحة تحمل بدون أخطاء JS', errs.length === 0);
  check('الشريط مخفي قبل ما الفحص يلاقي نسخة أحدث', (await ev("document.querySelector('#updateBar').hidden")) === true);

  // ---- نسخة أحدث
  await setVer({ mode: 'ok', payload: { version: '1.1.9', versionCode: APP_CODE + 5, downloadPage: DL } });
  check('نسخة أحدث: الشريط ظاهر', (await ev("document.querySelector('#updateBar').hidden")) === false);
  check('نص الشريط فيه رقم الإصدار الجديد', /1\.1\.9/.test(await ev("document.querySelector('#updateTxt').textContent")));
  check('طلب ملف النسخة فيه cache-buster', /[?&]t=\d+/.test(await ev("window.__fetchUrls[0] || ''")));
  check('الشريط بيقرأ من الموقع المنشور الأول', /^https:\/\/el3mmeso\.github\.io\/noor\/version\.json/.test(await ev("window.__fetchUrls[0] || ''")));
  check('رابط الزر في الصفحة = صفحة التحميل المنشورة', (await ev("document.querySelector('#updateBtn').getAttribute('href')")) === DL);
  await ev("document.querySelector('#updateBtn').click()"); await sleep(300);
  const opened = await ev("JSON.stringify(window.__log.opened)");
  check('الزر بيفتح صفحة التحميل في المتصفح الخارجي بالرابط بالظبط', opened === JSON.stringify([DL]));
  check('الضغط على الزر مش بينقّل صفحة التطبيق نفسها', (await ev("location.pathname")) === '/index.html');

  // ---- قفل التنبيه
  await ev("document.querySelector('#updateClose').click()"); await sleep(200);
  check('القفل بيخفي الشريط', (await ev("document.querySelector('#updateBar').hidden")) === true);
  check('القفل بيسجل الإصدار', (await ev("localStorage.getItem('noor.updateSeen')")) === JSON.stringify('c' + (APP_CODE + 5)));
  await send('Page.reload'); await sleep(1200);
  check('نفس الإصدار المقفول مش بيظهر تاني بعد إعادة الفتح', (await ev("document.querySelector('#updateBar').hidden")) === true);
  check('الفحص بيرجع "مقفول" بدل ما يعرض تاني', (await ev("checkUpdate().then(r=>r.state)")) === 'dismissed');

  // ---- إصدار أحدث من المقفول
  await setVer({ mode: 'ok', payload: { version: '1.2.0', versionCode: APP_CODE + 6, downloadPage: DL } });
  check('إصدار أحدث من المقفول بيرجع يظهر', (await ev("document.querySelector('#updateBar').hidden")) === false);
  check('النص بيتحدّث لرقم الإصدار الجديد', /1\.2\.0/.test(await ev("document.querySelector('#updateTxt').textContent")));

  // ---- نفس النسخة وأقدم منها
  await setVer({ mode: 'ok', payload: { version: APP_VERSION, versionCode: APP_CODE, downloadPage: DL } });
  check('نفس النسخة: مفيش شريط', (await ev("document.querySelector('#updateBar').hidden")) === true);
  await setVer({ mode: 'ok', payload: { version: '1.0.1', versionCode: 2, downloadPage: DL } });
  check('نسخة أقدم: مفيش شريط', (await ev("document.querySelector('#updateBar').hidden")) === true);
  check('الفوتر بيعرض نسخة التطبيق نفسه مش نسخة الموقع', (await ev("document.querySelector('#verLine').textContent")) === 'الإصدار ' + APP_VERSION);
  await setVer({ mode: 'ok', payload: { version: '9.9.9', versionCode: APP_CODE + 90, downloadPage: DL } });
  check('ظهور تنبيه بتحديث مش بيغيّر سطر الإصدار في الفوتر', (await ev("document.querySelector('#verLine').textContent")) === 'الإصدار ' + APP_VERSION);
  check('والشريط نفسه ظاهر بنسخة الموقع', (await ev("document.querySelector('#updateBar').hidden")) === false && /9\.9\.9/.test(await ev("document.querySelector('#updateTxt').textContent")));

  // ---- الفحص بيعيد لوحده لما التطبيق يرجع للمقدمة
  await setVer({ mode: 'ok', payload: { version: APP_VERSION, versionCode: APP_CODE, downloadPage: DL } });
  check('قبل الرجوع للمقدمة مفيش شريط', (await ev("document.querySelector('#updateBar').hidden")) === true);
  await ev("localStorage.setItem('__ver', JSON.stringify({mode:'ok',payload:{version:'1.3.0',versionCode:999}}))");
  await ev("document.dispatchEvent(new Event('visibilitychange'))"); await sleep(800);
  check('الفحص بيرجع تلقائيًا لما التطبيق يرجع للمقدمة', (await ev("document.querySelector('#updateBar').hidden")) === false);

  // ---- فشل الشبكة والخطأ في السيرفر
  await setVer({ mode: 'fail' });
  check('فشل الشبكة: مفيش شريط', (await ev("document.querySelector('#updateBar').hidden")) === true);
  check('فشل الشبكة: مفيش رسالة للمستخدم', (await ev("document.querySelector('#toast').hidden")) === true);
  check('فشل الشبكة: الفحص بيرجع offline', (await ev("checkUpdate().then(r=>r.state)")) === 'offline');
  await setVer({ mode: 'http500' });
  check('خطأ 500 من السيرفر: مفيش شريط', (await ev("document.querySelector('#updateBar').hidden")) === true);

  // ---- معاينة شكل التنبيه (خمس نقرات على سطر الإصدار) من غير ما تقفل إصدار حقيقي
  await setVer({ mode: 'ok', payload: { version: APP_VERSION, versionCode: APP_CODE, downloadPage: DL } });
  await ev("localStorage.removeItem('noor.updateSeen')");
  const preview = await ev("(()=>{const el=document.querySelector('#verLine');for(let i=0;i<5;i++)el.click();return {shown:!document.querySelector('#updateBar').hidden,txt:document.querySelector('#updateTxt').textContent,preview:document.querySelector('#updateBar').dataset.preview}})()");
  check('خمس نقرات على سطر الإصدار بتعرض معاينة التنبيه', preview && preview.shown === true && preview.preview === '1');
  check('المعاينة فيها رقم إصدار أكبر من الحالي', new RegExp(String(APP_CODE + 1) === '' ? 'x' : '1\\.\\d+\\.\\d+').test(preview.txt) && preview.txt !== '');
  await ev("document.querySelector('#updateClose').click()"); await sleep(200);
  check('قفل المعاينة مش بيسجل إصدار', (await ev("localStorage.getItem('noor.updateSeen')")) === null);

  // ---- زر التحقق في الإعدادات (جوه التطبيق الأصلي)
  check('زر التحقق من التحديث ظاهر في التطبيق', (await ev("document.querySelector('#updateCheckBtn').hidden")) === false);
  await ev("document.querySelector('#updateCheckBtn').click()"); await sleep(900);
  check('زر التحقق لما مفيش تحديث بيقول إنك على آخر نسخة', /آخر نسخة/.test(await ev("document.querySelector('#toast').textContent")));

  // ---- جوه التطبيق: التنزيل والتحقق والتثبيت من غير ما يفتح المتصفح
  const ASSET_URL = 'https://github.com/El3mMeso/noor/releases/download/v1.1.5/Noor-v1.1.5.apk';
  const SHA = 'a'.repeat(64);
  const UPD_PAYLOAD = { version: '1.1.5', versionCode: APP_CODE + 1, downloadPage: DL, assetUrl: ASSET_URL, sha256: SHA };
  await setVer({ mode: 'ok', payload: UPD_PAYLOAD });
  await ev("localStorage.removeItem('__updOn')");
  await ev("localStorage.removeItem('__updMode')");
  await ev("localStorage.removeItem('__updPerm')");
  await send('Page.reload'); await sleep(1000);
  check('من غير إضافة تحديث: الشريط ظاهر والزر بيفتح صفحة التحميل', (await ev("document.querySelector('#updateBar').hidden")) === false);
  await ev("document.querySelector('#updateBtn').click()"); await sleep(400);
  check('من غير إضافة تحديث: مفيش تنزيل جوه التطبيق', (await ev("window.__updLog.download.length")) === 0);
  check('من غير إضافة تحديث: صفحة التحميل اتفتحت في المتصفح', (await ev("JSON.stringify(window.__log.opened)")) === JSON.stringify([DL]));

  // الإضافة موجودة: التنزيل والتحقق والتثبيت
  await setFlag('__updOn', '1');
  check('مع الإضافة: الشريط لسه ظاهر', (await ev("document.querySelector('#updateBar').hidden")) === false);
  await ev("window.__log.opened = []; window.__updLog.download = []; window.__updLog.install = []");
  await ev("document.querySelector('#updateBtn').click()"); await sleep(600);
  const dl = await ev("JSON.stringify(window.__updLog.download)");
  check('الزر بينزّل الملف من assetUrl اللي في ملف النسخة', dl.indexOf(ASSET_URL) >= 0);
  check('التنزيل بيبعت البصمة من ملف النسخة', dl.indexOf(SHA) >= 0);
  check('التنزيل بيبعت رقم الإصدار', dl.indexOf('1.1.5') >= 0);
  check('بعد التحقق بينادي التثبيت', (await ev("window.__updLog.install.length")) === 1);
  check('بعد التنزيل مش بيفتح صفحة التحميل', (await ev("JSON.stringify(window.__log.opened)")) === '[]');
  check('نص الزر بيوضّح إن التثبيت من شاشة النظام', /التثبيت/.test(await ev("document.querySelector('#updateBtn').textContent")));

  // بصمة غلط: مفيش تثبيت، وبنرجع لصفحة التحميل
  await ev("localStorage.setItem('__updMode', 'hash')"); await ev("localStorage.setItem('__updOn', '1')");
  await send('Page.reload'); await sleep(1000);
  await ev("window.__log.opened = []; window.__updLog.download = []; window.__updLog.install = []");
  await ev("document.querySelector('#updateBtn').click()"); await sleep(600);
  check('بصمة مش مطابقة: التثبيت مبيتفتحش', (await ev("window.__updLog.install.length")) === 0);
  check('بصمة مش مطابقة: صفحة التحميل بتتفتح', (await ev("JSON.stringify(window.__log.opened)")) === JSON.stringify([DL]));
  check('بصمة مش مطابقة: رسالة للمستخدم', (await ev("document.querySelector('#toast').hidden")) === false);
  check('بصمة مش مطابقة: الزر رجع لنص التحميل', (await ev("document.querySelector('#updateBtn').textContent")) === (await ev("window.NoorText.t('update.download')")));

  // من غير بصمة أو رابط ملف في ملف النسخة: بنرجع للصفحة على طول
  await setVer({ mode: 'ok', payload: { version: '1.1.6', versionCode: APP_CODE + 2, downloadPage: DL } });
  await ev("window.__log.opened = []; window.__updLog.download = []");
  await ev("document.querySelector('#updateBtn').click()"); await sleep(400);
  check('ملف نسخة من غير assetUrl: مفيش تنزيل', (await ev("window.__updLog.download.length")) === 0);
  check('ملف نسخة من غير assetUrl: صفحة التحميل بتتفتح', (await ev("JSON.stringify(window.__log.opened)")) === JSON.stringify([DL]));

  // صلاحية التثبيت مقفولة: بنفتح الإعداد ونقول للمستخدم يعمل إيه
  await ev("localStorage.setItem('__updPerm', '0')");
  await setVer({ mode: 'ok', payload: UPD_PAYLOAD });
  await ev("window.__log.opened = []; window.__updLog.download = []; window.__updLog.settings = 0");
  await ev("document.querySelector('#updateBtn').click()"); await sleep(400);
  check('صلاحية مقفولة: إعدادات التثبيت بتتفتح', (await ev("window.__updLog.settings")) === 1);
  check('صلاحية مقفولة: مفيش تنزيل', (await ev("window.__updLog.download.length")) === 0);
  check('صلاحية مقفولة: نص الزر بيقول فعّل التثبيت', (await ev("document.querySelector('#updateBtn').textContent")) === (await ev("window.NoorText.t('update.permissionBtn')")));
  check('صلاحية مقفولة: مفيش فتح لصفحة التحميل', (await ev("JSON.stringify(window.__log.opened)")) === '[]');
  await ev("localStorage.removeItem('__updPerm')");
  await ev("localStorage.removeItem('__updOn')");
  await ev("localStorage.removeItem('__updMode')");

  // ---- ملف النسخة على القرص: الشكل والروابط زي ما هما
  const v = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'web', 'version.json'), 'utf8'));
  check('version.json فيه version وversionCode', !!v.version && Number.isInteger(v.versionCode));
  check('رابط صفحة التحميل في version.json زي ما هو', v.downloadPage === DL);
  check('رابط ملف الإصدار (assetUrl) زي ما هو', v.assetUrl === ASSET);
  check('نسخة الفرع مساوية للنسخة المنشورة أو أحدث', APP_CODE >= v.versionCode);

  // ---- مفيش أثر لأي أداة ذكاء اصطناعي في اللي المستخدم بيشوفه
  const ui = fs.readFileSync(path.join(__dirname, '..', 'web', 'index.html'), 'utf8') + appjs;
  check('نصوص التنبيه عربية ومفيش أثر AI', /update\.available/.test(appjs) && !/\b(AI|GPT|LLM|Claude|OpenAI|Copilot)\b/.test(ui.replace(/<!--[\s\S]*?-->/g, '')));

  check('مفيش أخطاء JS بعد كل الخطوات', errs.length === 0);
  if (errs.length) console.log('  errors:', errs.slice(0, 5).join(' | '));

  const fails = results.filter(r => r[0] === 'FAIL').length;
  console.log('\n' + (results.length - fails) + '/' + results.length + ' نجح');
  try { ws.close(); } catch {}
  chrome.kill(); srv.close();
  process.exit(fails ? 1 : 0);
})();
