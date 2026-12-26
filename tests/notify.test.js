// اختبار جدولة التنبيهات في التطبيق الأصلي: محاكاة لـCapacitor وإضافات أندرويد قبل تحميل الصفحة.
// بيتأكد إن القناة الصح بتتعمل بصوت حقيقي، والقناة القديمة بتتحذف، وإعادة المطابقة مش بتعمل تكرار ولا فجوة،
// وإن شاشة الصحة بتعرض التنبيه الجاي وحالة الإذن، وإن مفتاح إيقاف الـSW موجود.
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PORT = 8766, DBG = 9334;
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

const MOCK = `
window.__log = { channels: [], deleted: [], scheduled: [], cancelled: [], battery: false };
window.__pending = [];
window.__exact = 'granted';
window.__perm = 'granted';
window.Capacitor = {
  isNativePlatform: () => true,
  Plugins: {
    LocalNotifications: {
      checkPermissions: async () => ({ display: window.__perm }),
      requestPermissions: async () => ({ display: window.__perm }),
      createChannel: async (o) => { window.__log.channels.push(o); },
      deleteChannel: async (o) => { window.__log.deleted.push(o.id); },
      schedule: async (o) => {
        window.__log.scheduled.push(o.notifications);
        if (window.__noSchedule) return { notifications: [] };
        for (const n of o.notifications) {
          window.__pending = window.__pending.filter(p => p.id !== n.id);
          window.__pending.push({ id: n.id, channelId: n.channelId, schedule: { at: n.schedule.at } });
        }
        return { notifications: o.notifications.map(n => ({ id: n.id })) };
      },
      cancel: async (o) => {
        window.__log.cancelled.push(o.notifications.map(n => n.id));
        window.__pending = window.__pending.filter(p => !o.notifications.some(x => x.id === p.id));
      },
      getPending: async () => ({ notifications: window.__pending.slice() }),
      checkExactNotificationSetting: async () => ({ exact_alarm: window.__exact }),
      changeExactNotificationSetting: async () => { window.__log.exactOpened = true; }
    },
    NoorSystem: { openBatterySettings: async () => { window.__log.battery = true; } }
  }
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
  await ev("localStorage.clear()"); await send('Page.reload'); await sleep(1400);

  check('الصفحة تحمل بدون أخطاء JS', errs.length === 0);
  check('العداد ظاهر وإن التنبيهات مقفولة', (await ev("document.querySelector('#schedInfo').textContent")).includes('مقفولة'));
  check('مفيش قناة اتعملت قبل ما التنبيهات تتفتح', (await ev("window.__log.channels.length")) === 0);
  check('الـSW مبيتسجلش جوه التطبيق', (await ev("navigator.serviceWorker.getRegistrations().then(r=>r.length)")) === 0);
  check('زر البطارية وزر التجربة ظاهرين', (await ev("document.querySelector('#batteryBtn').hidden===false && document.querySelector('#testBtn').hidden===false")) === true);
  check('تنبيه قبل الأذان مقفول افتراضيًا', (await ev("document.querySelector('#preAdhanChk').checked")) === false);

  // نفتح التنبيهات وصوت الأذان
  await ev("document.querySelector('#soundChk').click()");
  await ev("document.querySelector('#notifyChk').click()");
  await sleep(900);
  const ch1 = await ev("JSON.stringify(window.__log.channels.slice(-2))");
  check('قناة المؤذن المختار بصوت adhan3', /noor-prayer-adhan3/.test(ch1) && /"sound":"adhan3"/.test(ch1));
  check('قناة «قبل الأذان» بأهمية 3 وصوت قصير', /noor-prayer-soon/.test(ch1) && /"importance":3/.test(ch1) && /"sound":"noor_tone"/.test(ch1));
  check('القناة القديمة اتحذفت', (await ev("window.__log.deleted.includes('noor-prayer')")) === true);
  const first = await ev("JSON.stringify(window.__log.scheduled[0][0])");
  check('كل تنبيه عليه channelId وصوت', /"channelId":"noor-prayer-adhan3"/.test(first) && /"sound":"adhan3"/.test(first));
  const n1 = await ev("window.__pending.length");
  check('عدد التنبيهات المجدولة منطقي', n1 >= 140 && n1 <= 155);
  check('العداد بيعرض العدد الحقيقي', (await ev("document.querySelector('#schedInfo').textContent")).includes(String(n1)));
  check('بيعرض التنبيه الجاي بالاسم والوقت', /التنبيه الجاي: (الفجر|الظهر|العصر|المغرب|العشاء) \d/.test(await ev("document.querySelector('#schedInfo').textContent")));
  check('بيعرض حالة الإذن والتنبيهات الدقيقة', (await ev("document.querySelector('#schedInfo').textContent")).includes('الإشعارات: مسموحة') && (await ev("document.querySelector('#schedInfo').textContent")).includes('التنبيهات الدقيقة: مسموحة'));

  // إعادة مطابقة بدون تغيير: مفيش جدولة جديدة ولا إلغاء
  await ev("window.__log.scheduled=[]; window.__log.cancelled=[]; scheduleNative()"); await sleep(800);
  check('إعادة المطابقة بدون تغيير مش بتجدول حاجة', (await ev("window.__log.scheduled.length")) === 0);
  check('إعادة المطابقة بدون تغيير مش بتلغي حاجة', (await ev("window.__log.cancelled.length")) === 0);
  check('مفيش تكرار في المجدول', (await ev("window.__pending.length")) === n1);

  // تغيير المؤذن: إعادة جدولة الكل على القناة الجديدة، والقناة القديمة بتتحذف
  await ev("(()=>{const s=document.querySelector('#adhanSel'); s.value='audio/adhan1.mp3'; s.dispatchEvent(new Event('change'))})()"); await sleep(900);
  check('تغيير المؤذن بيعيد الجدولة على القناة الجديدة', (await ev("window.__log.scheduled.length")) > 0 && (await ev("window.__pending.every(p=>p.channelId==='noor-prayer-adhan1')")) === true);
  check('قناة adhan3 القديمة اتحذفت', (await ev("window.__log.deleted.includes('noor-prayer-adhan3')")) === true);
  check('العدد لسه نفسه بعد التغيير (مفيش تكرار)', (await ev("window.__pending.length")) === n1);

  // تنبيه قبل الأذان
  await ev("window.__log.scheduled=[]; document.querySelector('#preAdhanChk').click()"); await sleep(900);
  const soon = await ev("JSON.stringify(window.__pending.filter(p=>p.channelId==='noor-prayer-soon').slice(0,2))");
  check('تنبيهات قبل الأذان اتجدولت على قناتها', /noor-prayer-soon/.test(soon));
  check('الجدولة زادت بعد تفعيل «قبل الأذان»', (await ev("window.__pending.length")) > n1);
  await ev("window.__log.scheduled=[]; (()=>{const s=document.querySelector('#preAdhanSel'); s.value='20'; s.dispatchEvent(new Event('change'))})()"); await sleep(900);
  check('تغيير المدة بيعيد جدولة تنبيهات «قبل الأذان» بس', (await ev("window.__log.scheduled.length")) === 1 && (await ev("window.__log.scheduled[0].every(n=>n.channelId==='noor-prayer-soon')")) === true);

  // «نغمة قصيرة»: مفيش أذان ونغمة حقيقية مش default
  await ev("(()=>{const s=document.querySelector('#adhanSel'); s.value=''; s.dispatchEvent(new Event('change'))})()"); await sleep(900);
  const chTone = await ev("JSON.stringify(window.__log.channels.slice(-2))");
  check('النغمة القصيرة قناتها noor-prayer-tone', /noor-prayer-tone/.test(chTone));
  check('مفيش أي قناة اتعملت بصوت default', (await ev("window.__log.channels.some(c=>String(c.sound)==='default')")) === false);

  // تنبيه التجربة
  await ev("window.__log.cancelled=[]; document.querySelector('#testBtn').click()"); await sleep(800);
  check('زر التجربة بيجدول تنبيه 999', (await ev("window.__pending.some(p=>p.id===999)")) === true);
  await ev("window.__log.cancelled=[]; scheduleNative()"); await sleep(800);
  check('إعادة المطابقة مش بتلغي تنبيه التجربة', (await ev("window.__pending.some(p=>p.id===999)")) === true);

  // التنبيهات الدقيقة مرفوضة
  await ev("window.__exact='denied'; scheduleNative()"); await sleep(900);
  check('تحذير التنبيهات الدقيقة ظاهر', (await ev("document.querySelector('#schedInfo').className")).includes('warn'));
  check('زر السماح بالتنبيهات الدقيقة ظاهر', (await ev("document.querySelector('#exactBtn').hidden")) === false);

  // صفر تنبيه مجدول
  await ev("window.__noSchedule=true; window.__pending=[]; window.__exact='granted'; scheduleNative()"); await sleep(900);
  check('صفر تنبيه بيطلع تحذير', (await ev("document.querySelector('#schedInfo').textContent")).includes('مفيش أي تنبيه مجدول'));

  // إشعارات مرفوضة
  await ev("window.__perm='denied'"); await ev("document.querySelector('#notifyChk').click(); document.querySelector('#notifyChk').click()"); await sleep(900);
  check('الإشعارات المرفوضة بتظهر كتحذير', (await ev("document.querySelector('#schedInfo').textContent")).includes('مرفوضة'));

  check('مفيش أخطاء JS بعد كل الخطوات', errs.length === 0);
  if (errs.length) console.log('  errors:', errs.slice(0, 5).join(' | '));

  // مفتاح إيقاف الـSW موجود في الملف
  const sw = fs.readFileSync(path.join(__dirname, '..', 'web', 'sw.js'), 'utf8');
  check('sw.js فيه مفتاح إيقاف للتطبيق الأصلي', /NATIVE_ORIGIN/.test(sw) && /registration\.unregister\(\)/.test(sw) && /caches\.delete/.test(sw) && /c\.navigate\(c\.url\)/.test(sw));
  check('sw.js لسه بيخدم الموقع العادي بالكاش', /stale-while-revalidate/.test(sw) && /clients\.claim\(\)/.test(sw));

  const fails = results.filter(r => r[0] === 'FAIL').length;
  console.log('\n' + (results.length - fails) + '/' + results.length + ' نجح');
  try { ws.close(); } catch {}
  chrome.kill(); srv.close();
  process.exit(fails ? 1 : 0);
})();
