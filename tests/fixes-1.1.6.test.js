// اختبارات إصلاحات 1.1.6: قناة الأذكار، أفق آيفون، طريقة الحساب، توقيت المدينة والفارق لكل وقت،
// فحص بيانات المصحف، سباق تبديل السور، وتهريب النصوص. نفس طريقة باقي الاختبارات: Chrome + CDP.
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const PORT = 8770, DBG = 9338;
const srv = http.createServer((q, r) => {
  const rel = q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0];
  const f = path.join(__dirname, '..', 'web', rel);
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); r.end(); }
    else { r.writeHead(200, { 'content-type': (types[path.extname(f)] || 'text/plain') + '; charset=utf-8' }); r.end(d); }
  });
}).listen(PORT);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + require('os').tmpdir() + '/cprof-' + DBG + '-' + process.pid, '--lang=ar', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (n, c) => { results.push([c ? 'PASS' : 'FAIL', n]); console.log(c ? '✓' : '✗', n); };

const MOCK = `
window.__log = { channels: [], deleted: [], scheduled: [], cancelled: [] };
window.__pending = [];
window.__platform = 'android';
window.__fake = {};
window.__delay = {};
window.Capacitor = {
  isNativePlatform: () => true,
  getPlatform: () => window.__platform,
  Plugins: {
    LocalNotifications: {
      checkPermissions: async () => ({ display: 'granted' }),
      requestPermissions: async () => ({ display: 'granted' }),
      createChannel: async o => { window.__log.channels.push(o); },
      deleteChannel: async o => { window.__log.deleted.push(o.id); },
      schedule: async o => {
        window.__log.scheduled.push(o.notifications);
        for (const n of o.notifications) {
          window.__pending = window.__pending.filter(p => p.id !== n.id);
          window.__pending.push({ id: n.id, channelId: n.channelId, sound: n.sound, schedule: { at: n.schedule.at } });
        }
        return { notifications: o.notifications.map(n => ({ id: n.id })) };
      },
      cancel: async o => {
        window.__log.cancelled.push(o.notifications.map(n => n.id));
        window.__pending = window.__pending.filter(p => !o.notifications.some(x => x.id === p.id));
      },
      getPending: async () => ({ notifications: window.__pending.slice() }),
      checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
      changeExactNotificationSetting: async () => {}
    },
    NoorSystem: { openBatterySettings: async () => {}, adhanUri: async o => ({ uri: 'file:///x/' + o.name + '.mp3' }) }
  }
};
window.__fake['version.json'] = { version: '1.0.1', versionCode: 2 };
const realFetch = window.fetch.bind(window);
window.fetch = function (u, o) {
  const url = typeof u === 'string' ? u : (u && u.url) || '';
  for (const k in window.__fake) if (url.indexOf(k) >= 0) return Promise.resolve(new Response(JSON.stringify(window.__fake[k]), { status: 200, headers: { 'content-type': 'application/json' } }));
  for (const k in window.__delay) if (url.indexOf(k) >= 0) return new Promise(res => setTimeout(() => res(realFetch(u, o)), window.__delay[k]));
  return realFetch(u, o);
};
`;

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
  await send('Page.navigate', { url: 'http://localhost:' + PORT + '/index.html' }); await sleep(1200);
  await ev("localStorage.clear()"); await send('Page.reload'); await sleep(1500);

  check('الصفحة تحمل بدون أخطاء JS', errs.length === 0);
  const APP_VER = (fs.readFileSync(path.join(__dirname, '..', 'web', 'app.js'), 'utf8').match(/APP_VERSION = '([^']+)'/) || [])[1];
  check('الإصدار الحالي في الفوتر', (await ev("document.querySelector('#verLine').textContent")) === 'الإصدار ' + APP_VER);

  // ---- 1) طريقة الحساب: دبي على الإمارات، ومفيش مدينة تانية اتغيرت
  const m = JSON.parse(await ev(`JSON.stringify({
    dubai: methodFor(25.2048,55.2708), abudhabi: methodFor(24.4539,54.3773), doha: methodFor(25.2854,51.5310),
    cairo: methodFor(30.0444,31.2357), alex: methodFor(31.2001,29.9187), aswan: methodFor(24.0889,32.8998), minya: methodFor(28.1099,30.7503),
    makkah: methodFor(21.4225,39.8262), madinah: methodFor(24.4672,39.6111), riyadh: methodFor(24.7136,46.6753),
    london: methodFor(51.5074,-0.1278), istanbul: methodFor(41.0082,28.9784), casablanca: methodFor(33.5731,-7.5898)
  })`));
  check('دبي بقت طريقة الإمارات', m.dubai === 'dubai');
  check('أبوظبي كمان على الإمارات', m.abudhabi === 'dubai');
  check('الدوحة فضلت على أم القرى', m.doha === 'makkah');
  check('مصر زي ما هي (القاهرة/إسكندرية/أسوان/المنيا)', m.cairo === 'egypt' && m.alex === 'egypt' && m.aswan === 'egypt' && m.minya === 'egypt');
  check('مكة/المدينة/الرياض زي ما هم', m.makkah === 'makkah' && m.madinah === 'makkah' && m.riyadh === 'makkah');
  check('لندن/إسطنبول/الدار البيضاء زي ما هم', m.london === 'mwl' && m.istanbul === 'mwl' && m.casablanca === 'mwl');

  // مقارنة شبكة كاملة بالدالة القديمة: أي فرق لازم يكون داخل صندوق الإمارات
  const grid = JSON.parse(await ev(`(() => {
    const old = (lat, lon) => {
      if (lat > 22 && lat < 32 && lon > 24 && lon < 37) return 'egypt';
      if (lat > 15 && lat < 33 && lon > 34 && lon < 56) return 'makkah';
      if (lat > 22 && lat < 27 && lon > 51 && lon < 57) return 'dubai';
      return 'mwl';
    };
    let diffs = 0, outside = 0, sample = [];
    for (let lat = 10; lat <= 60; lat += 0.5) for (let lon = -20; lon <= 70; lon += 0.5) {
      const a = old(lat, lon), b = methodFor(lat, lon);
      if (a === b) continue;
      diffs++;
      const inUae = lat > 22 && lat < 27 && lon > 51.6 && lon < 57;
      if (!inUae || a !== 'makkah' || b !== 'dubai') { outside++; if (sample.length < 5) sample.push(lat + ',' + lon + ' ' + a + '->' + b); }
    }
    return JSON.stringify({ diffs, outside, sample });
  })()`));
  check('مفيش أي فرق بره صندوق الإمارات (تحويل من مكة لإمارات بس)', grid.outside === 0 && grid.diffs > 0);
  if (grid.outside) console.log('  sample:', grid.sample.join(' | '));

  // ---- 2) الفارق لكل وقت لوحده: الذهاب والعودة عبر أيام تغيير التوقيت الصيفي
  const dst = JSON.parse(await ev(`(() => {
    const tzs = ['Africa/Cairo','Europe/London','Africa/Casablanca','Europe/Istanbul','Asia/Riyadh','Asia/Jerusalem','Asia/Amman','Asia/Dubai'];
    const days = ['2026-03-26','2026-03-27','2026-03-28','2026-03-29','2026-04-23','2026-04-24','2026-04-25','2026-10-23','2026-10-24','2026-10-25','2026-10-29','2026-10-30','2026-10-31','2027-03-26','2027-03-27','2027-03-28','2027-10-29','2027-10-30','2027-10-31'];
    let total = 0, gap = 0, other = 0, sample = [];
    for (const tz of tzs) {
      const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
      for (const ds of days) {
        const day = new Date(ds + 'T12:00:00');
        const base = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate());
        for (let h = 0; h < 24; h += 0.5) {
          total++;
          const want = String(Math.floor(h)).padStart(2,'0') + ':' + (h % 1 ? '30' : '00');
          const got = fmt.format(toInstant(day, h, tz));
          if (got === want) continue;
          // ساعة مش موجودة أصلاً (فجوة التوقيت الصيفي): بنتأكد إنها مش موجودة بأي فارق توقيت معروف
          let exists = false;
          if (h < 3) for (let off = -12; off <= 14; off += 0.25) {
            if (fmt.format(new Date(base + (h - off) * 36e5)) === want) { exists = true; break; }
          }
          if (h < 3 && !exists) { gap++; continue; }
          other++; if (sample.length < 6) sample.push(tz + ' ' + ds + ' ' + want + '->' + got);
        }
      }
    }
    return JSON.stringify({ total, gap, other, sample });
  })()`));
  check('كل وقت بيرجع لنفس ساعته في كل المناطق (منها أيام التوقيت الصيفي)', dst.other === 0);
  if (dst.other) console.log('  sample:', dst.sample.join(' | '));

  // ---- 3) فحص بيانات المصحف
  const q = JSON.parse(await ev(`JSON.stringify({
    good: metaOk(Q.meta),
    short: metaOk(Q.meta.slice(0, 113)),
    zero: metaOk(Q.meta.map((s, i) => i === 5 ? Object.assign({}, s, { count: 0 }) : s)),
    ayOk: ayahsOk(new Array(Q.meta[1].count).fill('نص'), 2, Q.meta),
    ayShort: ayahsOk(['نص'], 2, Q.meta),
    ayEmpty: ayahsOk(new Array(Q.meta[1].count).fill('نص').map((v, i) => i === 3 ? '  ' : v), 2, Q.meta),
    ayNotString: ayahsOk(new Array(Q.meta[1].count).fill('نص').map((v, i) => i === 7 ? 5 : v), 2, Q.meta)
  })`));
  check('فهرس ١١٤ سورة سليم', q.good === true);
  check('فهرس ناقص سورة بيترفض', q.short === false);
  check('سورة بعدد آيات صفر بتترفض', q.zero === false);
  check('ملف سورة بعدد الآيات الصح بيعدي', q.ayOk === true);
  check('ملف سورة ناقص بيترفض', q.ayShort === false);
  check('آية فاضية بترفض الملف', q.ayEmpty === false);
  check('آية مش نص بترفض الملف', q.ayNotString === false);

  // رسالة واضحة بدل عرض نص ناقص
  await ev("window.__fake['data/q/2.json'] = ['آية ١','آية ٢','آية ٣','آية ٤','آية ٥','آية ٦','آية ٧','آية ٨','آية ٩','آية ١٠']; openSurah(2)");
  await sleep(900);
  const msg = await ev("document.querySelector('#qMsg').textContent");
  check('ملف ناقص بيطلع رسالة عربية واضحة', /مش مطابق للفهرس/.test(msg) && /٢٨٦/.test(msg) && /١٠/.test(msg));
  check('ملف ناقص مبيعرضش أي آية', (await ev("document.querySelectorAll('#qAyahs .ay').length")) === 0);
  check('القارئ مقفول عند الخطأ', (await ev("document.querySelector('#qReader').hidden")) === true);

  // ---- 4) تهريب النصوص
  await ev("window.__fake['data/q/112.json'] = ['<b>خطر</b>','ب','ج','د']; openSurah(112)");
  await sleep(900);
  const html = await ev("document.querySelector('#qAyahs').innerHTML");
  check('نص الآية بيتهرّب قبل HTML', html.indexOf('&lt;b&gt;') >= 0 && html.indexOf('<b>') < 0);
  check('مفيش عنصر HTML اتكوّن من نص الآية', (await ev("document.querySelectorAll('#qAyahs .ay b').length")) === 0);
  const dh = await ev("document.querySelector('#adhkarList').innerHTML");
  check('نصوص الأذكار متهرّبة كمان', dh.length > 100 && dh.indexOf('<script') < 0);

  // ---- 5) سباق تبديل السور
  await ev("delete window.__fake['data/q/2.json']; delete window.__fake['data/q/112.json'];");
  await ev("window.__fake['data/ar.muyassar/2.json'] = ['TF-2-0']; window.__fake['data/ar.muyassar/114.json'] = ['TF-114-0']; window.__delay['data/q/2.json'] = 800;");
  await ev("openSurah(2); openSurah(114); 1");
  await sleep(2000);
  const race = JSON.parse(await ev("JSON.stringify({ cur: Q.cur, len: Q.ayahs.length, tf: (Q.tafsir || [])[0], title: document.querySelector('#qTitle').textContent, ays: document.querySelectorAll('#qAyahs .ay').length, first: (document.querySelector('#qAyahs .at') || {}).textContent })"));
  const bare = s => String(s || '').replace(/\u0671/g, 'ا').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '');
  check('السورة الأخيرة هي اللي فضلت مفتوحة', race.cur === 114 && race.len === 6);
  check('التفسير تبع السورة المفتوحة (مش السورة القديمة)', race.tf === 'TF-114-0');
  check('العنوان والآيات بتوع السورة الأخيرة', race.ays === 6 && bare(race.title).indexOf('الناس') >= 0);
  check('نص الآية الأولى من الناس', bare(race.first).indexOf('قل أعوذ برب الناس') >= 0);
  await ev("delete window.__delay['data/q/2.json']");

  // ---- 6) قناة الأذكار
  await ev("window.__log.channels = []; window.__log.scheduled = []; window.__pending = []; document.querySelector('#adhkarChk').click()");
  await sleep(1000);
  const adh = JSON.parse(await ev("JSON.stringify({ ch: window.__log.channels.filter(c => c.id === 'noor-adhkar'), n: window.__pending.filter(p => p.channelId === 'noor-adhkar').length, badSound: window.__pending.filter(p => p.channelId === 'noor-adhkar' && p.sound !== 'noor_tone').length, adhan: window.__pending.filter(p => p.sound === 'adhan3').length })"));
  check('قناة noor-adhkar بتتعمل بنغمة قصيرة', adh.ch.length === 1 && adh.ch[0].sound === 'noor_tone');
  check('تذكيرات الأذكار اتجدولت على قناتها', adh.n > 0);
  check('مفيش تذكير أذكار بصوت أذان', adh.badSound === 0 && adh.adhan === 0);

  // ---- 7) أفق الجدولة على آيفون
  await ev("['#notifyChk','#preAdhanChk','#iqamaChk'].forEach(s => { const e = document.querySelector(s); if (!e.checked) e.click(); })");
  await sleep(1200);
  await ev("window.__pending = []; window.__platform = 'ios'; scheduleNative()"); await sleep(1200);
  const ios = await ev("window.__pending.length");
  const iosH = await ev("horizonDays()");
  await ev("window.__pending = []; window.__platform = 'android'; scheduleNative()"); await sleep(1200);
  const andr = await ev("window.__pending.length");
  const andH = await ev("horizonDays()");
  check('أفق آيفون ٣ أيام', iosH === 3);
  check('أفق أندرويد ٣٠ يوم زي ما هو', andH === 30);
  check('عدد تنبيهات آيفون تحت حد ٦٤', ios > 20 && ios <= 64);
  check('أندرويد لسه بيجدول أكتر من ٦٤', andr > 64);

  check('مفيش أخطاء JS بعد كل الخطوات', errs.length === 0);
  if (errs.length) console.log('  errors:', errs.slice(0, 5).join(' | '));

  // ---- 8) توقيت المدينة مش توقيت الجهاز (لندن على جهاز في القاهرة)
  await ev("localStorage.setItem('noor.settings', JSON.stringify({ city: 13 }))");
  await send('Page.reload'); await sleep(1500);
  const tzr = JSON.parse(await ev(`(() => {
    const now = new Date('2026-12-27T22:30:00Z'); // القاهرة ٠٠:٣٠ يوم ٢٨ · لندن ٢٢:٣٠ يوم ٢٧
    const cd = cityDate('Europe/London', now), tf = timesFor(now);
    return JSON.stringify({ devDay: now.getDate(), cityDay: cd.getDate(), tfDay: tf.day.getDate(), city: tf.p.name, tz: tf.p.tz, greg: document.querySelector('#greg').textContent });
  })()`));
  check('تاريخ الجهاز في القاهرة يوم ٢٨', tzr.devDay === 28);
  check('تاريخ المدينة (لندن) يوم ٢٧', tzr.cityDay === 27);
  check('المواقيت محسوبة على يوم لندن', tzr.tfDay === 27 && tzr.city === 'لندن' && tzr.tz === 'Europe/London');
  const londonTimes = JSON.parse(await ev(`(() => {
    const tf = timesFor(new Date('2026-12-27T22:30:00Z'));
    return JSON.stringify({ fajr: tf.t.fajr, isha: tf.t.isha, highLat: tf.t.highLat });
  })()`));
  check('مواقيت لندن الشتوية منطقية (فجر ~٦، عشاء ~١٨)', londonTimes.fajr > 5.5 && londonTimes.fajr < 7 && londonTimes.isha > 17 && londonTimes.isha < 19);

  // ---- 9) الموقع الحالي (مفيش مدينة): الفارق من منطقة الجهاز
  await ev("localStorage.setItem('noor.settings', JSON.stringify({ city: 0, geo: { lat: 30.04, lon: 31.24, at: Date.now() } }))");
  await send('Page.reload'); await sleep(1500);
  const geo = JSON.parse(await ev(`(() => {
    const day = new Date('2026-12-27T12:00:00');
    const fmt = new Intl.DateTimeFormat('en-GB', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
    let bad = 0, sample = '';
    for (let h = 0; h < 24; h += 0.5) {
      const got = fmt.format(toInstant(day, h, null));
      const want = String(Math.floor(h)).padStart(2,'0') + ':' + (h % 1 ? '30' : '00');
      if (got !== want) { bad++; if (!sample) sample = want + '->' + got; }
    }
    const tf = timesFor(new Date('2026-12-27T12:00:00'));
    return JSON.stringify({ tz: place().tz, name: tf.p.name, bad, sample, fajr: tf.t.fajr });
  })()`));
  check('الموقع الحالي بيستخدم منطقة الجهاز', geo.tz === null && geo.name === 'موقعك الحالي');
  check('كل وقت بيرجع لساعته بمنطقة الجهاز', geo.bad === 0);
  if (geo.bad) console.log('  geo sample:', geo.sample);
  check('فجر القاهرة من الموقع الحالي في مكانه', geo.fajr > 5 && geo.fajr < 6.4);

  const fails = results.filter(r => r[0] === 'FAIL').length;
  console.log('\n' + (results.length - fails) + '/' + results.length + ' نجح');
  try { ws.close(); } catch {}
  chrome.kill(); srv.close();
  process.exit(fails ? 1 : 0);
})();
