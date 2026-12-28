// قاعدة العشاء في تقويم أم القرى: ٩٠ دقيقة بعد المغرب، و١٢٠ في ليالي رمضان.
// الاختبار بيشتغل على مكة والمدينة، وبيتأكد إن باقي طرق الحساب ما اتغيّرتش.
// الليالي بتتحدد بالتاريخ الهجري بتاع اليوم المدني نفسه (اللي التقويم بيعرضه)،
// والليلة بتبدأ عند مغرب اليوم، فليلة رمضان الأولى هي ليلة آخر يوم في شعبان.
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const PORT = 8774, DBG = 9342;
const srv = http.createServer((q, r) => {
  const rel = q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0];
  fs.readFile(path.join(__dirname, '..', 'web', rel), (e, d) => {
    if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': (types[path.extname(rel)] || 'text/plain') + '; charset=utf-8' }); r.end(d); }
  });
}).listen(PORT);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + require('os').tmpdir() + '/cprof-' + DBG + '-' + process.pid, '--lang=ar', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (n, c) => { results.push([c ? 'PASS' : 'FAIL', n]); console.log(c ? '✓' : '✗', n); };

// كل يوم مدني: تاريخه الهجري (اللي التقويم بيعرضه لليوم نفسه) وعدد دقايق العشاء بعد المغرب
const SCAN = `(() => {
  const out = [];
  const start = new Date(2027, 0, 1, 12);
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  for (let i = 0; i < 150; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12);
    const tf = timesFor(d);
    const h = hijriAt(tf.p.tz, toInstant(tf.day, 12, tf.p.tz).getTime());
    if (!h) return JSON.stringify({ err: 'no hijri' });
    out.push({ date: ymd(tf.day), hm: h.m, hd: h.d, mins: Math.round((tf.t.isha - tf.t.maghrib) * 60) });
  }
  return JSON.stringify(out);
})()`;

function pick(rows) {
  const i9 = rows.map((r, i) => r.hm === 9 ? i : -1).filter(i => i >= 0);
  const first9 = i9[0], last9 = i9[i9.length - 1];
  const find = (m, d) => rows.find(r => r.hm === m && r.hd === d);
  return {
    nights: i9.length,
    before: rows[first9 - 1],           // آخر يوم في شعبان: ليلة أول رمضان
    first: rows[first9],                // أول يوم في رمضان
    mid: find(9, 15),
    last: rows[last9],                  // آخر يوم في رمضان: ليلة أول شوال
    after: rows[last9 + 1],
    shaban: find(8, 15),
    shawwal: find(10, 15)
  };
}

(async () => {
  let tgt;
  for (let i = 0; i < 40; i++) { try { tgt = (await (await fetch('http://127.0.0.1:' + DBG + '/json')).json()).find(t => t.type === 'page'); if (tgt) break; } catch {} await sleep(250); }
  const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0, pend = {}, errs = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || 'exc'); };
  const send = (method, params = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const ev = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result.result.value;
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setTimezoneOverride', { timezoneId: 'Africa/Cairo' });
  await send('Page.navigate', { url: 'http://localhost:' + PORT + '/index.html' }); await sleep(1300);
  await ev("localStorage.clear()"); await send('Page.reload'); await sleep(1500);

  check('الصفحة تحمل بدون أخطاء JS', errs.length === 0);

  // ---- مكة
  await ev("S.city = 5; S.method = 'makkah'; S.methodAuto = true; save()");
  const mkRaw = JSON.parse(await ev(SCAN));
  if (mkRaw.err) console.log('  scan error:', mkRaw.err);
  const mk = pick(mkRaw);
  console.log('  مكة:', JSON.stringify(mk));
  check('مكة: رمضان ٢٩ ولا ٣٠ ليلة', mk.nights >= 29 && mk.nights <= 30);
  check('مكة: ليلة أول رمضان (مغرب آخر شعبان) ١٢٠ دقيقة', mk.before && mk.before.mins === 120);
  check('مكة: أول يوم في رمضان ١٢٠ دقيقة', mk.first && mk.first.mins === 120);
  check('مكة: ليلة ١٥ رمضان ١٢٠ دقيقة', mk.mid && mk.mid.mins === 120);
  check('مكة: ليلة آخر رمضان (مغرب أول شوال) رجعت ٩٠ دقيقة', mk.last && mk.last.mins === 90);
  check('مكة: أول يوم في شوال ٩٠ دقيقة', mk.after && mk.after.mins === 90);
  check('مكة: ليلة في شعبان ٩٠ دقيقة', mk.shaban && mk.shaban.mins === 90);
  check('مكة: ليلة في شوال ٩٠ دقيقة', mk.shawwal && mk.shawwal.mins === 90);

  // ---- المدينة
  await ev("S.city = 6; S.method = 'makkah'; S.methodAuto = true; save()");
  const md = pick(JSON.parse(await ev(SCAN)));
  console.log('  المدينة:', JSON.stringify(md));
  check('المدينة: ليلة أول رمضان ١٢٠ دقيقة', md.before && md.before.mins === 120);
  check('المدينة: ليلة ١٥ رمضان ١٢٠ دقيقة', md.mid && md.mid.mins === 120);
  check('المدينة: ليلة آخر رمضان رجعت ٩٠ دقيقة', md.last && md.last.mins === 90);
  check('المدينة: ليلة في شعبان ٩٠ دقيقة', md.shaban && md.shaban.mins === 90);
  check('المدينة: ليلة في شوال ٩٠ دقيقة', md.shawwal && md.shawwal.mins === 90);
  check('مكة والمدينة بيتفقوا على نفس الليالي', mk.before.date === md.before.date && mk.last.date === md.last.date && mk.nights === md.nights);

  // ---- باقي الطرق ما اتغيّرتش (نفس النتيجة من الدالة الصافية)
  const other = JSON.parse(await ev(`(() => {
    const out = {};
    for (const m of ['egypt', 'mwl', 'karachi', 'dubai']) {
      S.city = 0; S.method = m; S.methodAuto = false;
      const day = new Date(2027, 1, 20, 12); // جوه رمضان
      const tf = timesFor(day);
      const pure = Prayer.compute(tf.day, tf.p.lat, tf.p.lon, tf.tz, { method: m, hanafi: S.hanafi });
      out[m] = +(tf.t.isha - pure.isha).toFixed(6);
    }
    return JSON.stringify(out);
  })()`));
  console.log('  فرق باقي الطرق عن الدالة الصافية:', JSON.stringify(other));
  check('مصر/رابطة العالم/كراتشي/دبي: العشاء زي ما هو في رمضان', other.egypt === 0 && other.mwl === 0 && other.karachi === 0 && other.dubai === 0);

  // ---- القاعدة تتبع الطريقة مش المدينة
  const byMethod = JSON.parse(await ev(`(() => {
    S.city = 0; S.method = 'makkah'; S.methodAuto = false;
    const a = timesFor(new Date(2027, 1, 20, 12));
    S.method = 'egypt';
    const b = timesFor(new Date(2027, 1, 20, 12));
    return JSON.stringify({ makkah: Math.round((a.t.isha - a.t.maghrib) * 60), egypt: Math.round((b.t.isha - b.t.maghrib) * 60) });
  })()`));
  check('طريقة أم القرى بتدي ١٢٠ في رمضان على أي إحداثيات', byMethod.makkah === 120);
  check('طريقة مصر على نفس اليوم مش ١٢٠', byMethod.egypt !== 120);

  check('مفيش أخطاء JS بعد كل الخطوات', errs.length === 0);
  if (errs.length) console.log('  errors:', errs.slice(0, 4).join(' | '));

  const fails = results.filter(r => r[0] === 'FAIL').length;
  console.log('\n' + (results.length - fails) + '/' + results.length + ' نجح');
  try { ws.close(); } catch {}
  chrome.kill(); srv.close();
  process.exit(fails ? 1 : 0);
})();
