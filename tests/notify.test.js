// اختبار جدولة التنبيهات في التطبيق الأصلي: بنعمل محاكاة لـCapacitor وإضافات أندرويد قبل تحميل الصفحة،
// ونتأكد إن القناة الصح بتتعمل بصوت حقيقي، وإن القناة القديمة بتتحذف، وإن العدّاد المعروض هو العدد الحقيقي.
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
const apply = () => {
  const ids = new Set((window.__log.scheduled[window.__log.scheduled.length - 1] || []).map(n => n.id));
  window.__pending = (window.__log.scheduled[window.__log.scheduled.length - 1] || []).map(n => ({ id: n.id, schedule: { at: n.schedule.at } }));
};
window.Capacitor = {
  isNativePlatform: () => true,
  Plugins: {
    LocalNotifications: {
      checkPermissions: async () => ({ display: window.__perm }),
      requestPermissions: async () => ({ display: window.__perm }),
      createChannel: async (o) => { window.__log.channels.push(o); },
      deleteChannel: async (o) => { window.__log.deleted.push(o.id); },
      schedule: async (o) => { window.__log.scheduled.push(o.notifications); apply(); return { notifications: o.notifications.map(n => ({ id: n.id })) }; },
      cancel: async (o) => { window.__log.cancelled.push(o.notifications.map(n => n.id)); window.__pending = window.__pending.filter(n => !o.notifications.some(x => x.id === n.id)); },
      getPending: async () => ({ notifications: window.__pending }),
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
  check('زر البطارية ظاهر في التطبيق', (await ev("document.querySelector('#batteryBtn').hidden")) === false);

  // نفتح التنبيهات وصوت الأذان
  await ev("document.querySelector('#soundChk').click()");
  await ev("document.querySelector('#notifyChk').click()");
  await sleep(900);
  const ch1 = await ev("JSON.stringify(window.__log.channels[window.__log.channels.length-1])");
  check('القناة باسم المؤذن المختار', /noor-prayer-adhan3/.test(ch1) && /"sound":"adhan3"/.test(ch1));
  check('القناة القديمة اتحذفت', (await ev("window.__log.deleted.includes('noor-prayer')")) === true);
  const first = await ev("JSON.stringify(window.__log.scheduled[0][0])");
  check('كل تنبيه عليه channelId وصوت', /"channelId":"noor-prayer-adhan3"/.test(first) && /"sound":"adhan3"/.test(first));
  check('الجدولة قبل الإلغاء (مفيش إلغاء قبل أول جدولة)', (await ev("window.__log.cancelled.length")) === 0);
  const n1 = await ev("window.__pending.length");
  check('عدد التنبيهات المجدولة منطقي', n1 >= 140 && n1 <= 210);
  check('العداد بيعرض العدد الحقيقي', (await ev("document.querySelector('#schedInfo').textContent")).includes(String(n1)));

  // تغيير المؤذن: قناة جديدة والقناة السابقة بتتحذف
  await ev("(()=>{const s=document.querySelector('#adhanSel'); s.value='audio/adhan1.mp3'; s.dispatchEvent(new Event('change'))})()");
  await sleep(800);
  const ch2 = await ev("JSON.stringify(window.__log.channels[window.__log.channels.length-1])");
  check('قناة المؤذن ١ بصوت adhan1', /noor-prayer-adhan1/.test(ch2) && /"sound":"adhan1"/.test(ch2));
  check('قناة adhan3 القديمة اتحذفت', (await ev("window.__log.deleted.includes('noor-prayer-adhan3')")) === true);

  // «نغمة قصيرة»: مفيش أذان، ونغمة حقيقية من res/raw مش 'default'
  await ev("(()=>{const s=document.querySelector('#adhanSel'); s.value=''; s.dispatchEvent(new Event('change'))})()");
  await sleep(800);
  const ch3 = await ev("JSON.stringify(window.__log.channels[window.__log.channels.length-1])");
  check('النغمة القصيرة قناتها noor-prayer-tone', /noor-prayer-tone/.test(ch3));
  check('صوت النغمة ملف حقيقي مش default', /"sound":"noor_tone"/.test(ch3) && !/default/.test(ch3));
  check('مفيش أي قناة اتعملت بصوت default', (await ev("window.__log.channels.some(c=>String(c.sound)==='default')")) === false);

  // صوت الأذان مقفول: نغمة قصيرة برضه
  await ev("document.querySelector('#soundChk').click()"); await sleep(800);
  const ch4 = await ev("JSON.stringify(window.__log.channels[window.__log.channels.length-1])");
  check('صوت الأذان مقفول = نغمة قصيرة مش أذان', /noor-prayer-tone/.test(ch4) && !/adhan\d/.test(ch4));

  // التنبيهات الدقيقة مرفوضة
  await ev("window.__exact='denied'; document.querySelector('#notifyChk').click(); document.querySelector('#notifyChk').click()"); await sleep(900);
  check('تحذير التنبيهات الدقيقة ظاهر', (await ev("document.querySelector('#schedInfo').className")).includes('warn'));
  check('زر السماح بالتنبيهات الدقيقة ظاهر', (await ev("document.querySelector('#exactBtn').hidden")) === false);

  // صفر تنبيه مجدول = تحذير واضح
  await ev("window.__pending=[]; window.__exact='granted'; document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true}); document.dispatchEvent(new Event('visibilitychange'))");
  await sleep(700);
  check('صفر تنبيه بيطلع تحذير', (await ev("document.querySelector('#schedInfo').textContent")).includes('مفيش أي تنبيه مجدول'));

  // إشعارات مرفوضة
  await ev("window.__perm='denied'"); await ev("document.querySelector('#notifyChk').click(); document.querySelector('#notifyChk').click()"); await sleep(900);
  check('الإشعارات المرفوضة بتظهر كتحذير', (await ev("document.querySelector('#schedInfo').textContent")).includes('مرفوضة'));

  check('مفيش أخطاء JS بعد كل الخطوات', errs.length === 0);
  if (errs.length) console.log('  errors:', errs.slice(0, 5).join(' | '));

  const fails = results.filter(r => r[0] === 'FAIL').length;
  console.log('\n' + (results.length - fails) + '/' + results.length + ' نجح');
  try { ws.close(); } catch {}
  chrome.kill(); srv.close();
  process.exit(fails ? 1 : 0);
})();
