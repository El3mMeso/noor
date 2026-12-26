// اختبارات الدفعة ب: ويدجت الشاشة الرئيسية، تلاوة مع تتبع الآية وتحميل السورة للأوفلاين،
// وبحث في كلمات القرآن. نفس طريقة باقي الاختبارات: Chrome بلا واجهة + CDP.
// الصوت بيتحاكى محليًا (مفيش تحميل حقيقي من everyayah.com)، والويدجت بيتحاكى بإضافة NoorWidget.
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const PORT = 8768, DBG = 9336;
const srv = http.createServer((q, r) => {
  const rel = q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0];
  const f = path.join(__dirname, '..', 'web', rel);
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); r.end(); }
    else { r.writeHead(200, { 'content-type': (types[path.extname(f)] || 'text/plain') + '; charset=utf-8' }); r.end(d); }
  });
}).listen(PORT);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + require('os').tmpdir() + '/cprof-' + DBG + '-' + process.pid, '--lang=ar', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (n, c) => { results.push([c ? 'PASS' : 'FAIL', n]); console.log(c ? '✓' : '✗', n); };

const MP3_B64 = 'SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYyLjEyLjEwMwAAAAAAAAAAAAAA/+M4wAAAAAAAAAAAAEluZm8AAAAPAAAABQAAA6gAYmJiYmJiYmJiYmJiYmJiYmJiYomJiYmJiYmJiYmJiYmJiYmJiYmJsbGxsbGxsbGxsbGxsbGxsbGxsbHY2NjY2NjY2NjY2NjY2NjY2NjY2P//////////////////////////AAAAAExhdmM2Mi4yOAAAAAAAAAAAAAAAACQCwAAAAAAAAAOodC4atgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/+MoxAAAAANIAAAAAExBTUVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MoxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MoxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MoxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MoxHwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
// ملف MP3 حقيقي قصير (صمت ٠.٢ ثانية) عشان نتأكد إن التشغيل فعلًا بيشتغل مش بس إن المتصفح أخد العنوان
const MOCK = `
window.__mp3 = () => { const bin = atob('SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYyLjEyLjEwMwAAAAAAAAAAAAAA/+M4wAAAAAAAAAAAAEluZm8AAAAPAAAABQAAA6gAYmJiYmJiYmJiYmJiYmJiYmJiYomJiYmJiYmJiYmJiYmJiYmJiYmJsbGxsbGxsbGxsbGxsbGxsbGxsbHY2NjY2NjY2NjY2NjY2NjY2NjY2P//////////////////////////AAAAAExhdmM2Mi4yOAAAAAAAAAAAAAAAACQCwAAAAAAAAAOodC4atgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/+MoxAAAAANIAAAAAExBTUVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MoxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MoxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MoxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MoxHwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV'); const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; };
window.__widget = [];
window.__audioFetches = 0;
window.__netFail = false;
// كل طلبات everyayah بتتحاكى محليًا: بنرجع بايتات وهمية عشان الاختبار ما ينزلش صوت حقيقي
const realFetch = window.fetch.bind(window);
window.fetch = function (u, o) {
  const url = typeof u === 'string' ? u : (u && u.url) || '';
  if (url.indexOf('everyayah.com') >= 0) {
    window.__audioFetches++;
    if (window.__netFail) return Promise.reject(new TypeError('Failed to fetch'));
    return Promise.resolve(new Response(window.__mp3(), { status: 200, headers: { 'content-type': 'audio/mpeg' } }));
  }
  return realFetch(u, o);
};
window.Capacitor = {
  isNativePlatform: () => true,
  Plugins: {
    NoorWidget: { setSchedule: async o => { window.__widget.push(o); }, clear: async () => {} },
    LocalNotifications: {
      checkPermissions: async () => ({ display: 'granted' }),
      requestPermissions: async () => ({ display: 'granted' }),
      createChannel: async () => {},
      deleteChannel: async () => {},
      schedule: async o => ({ notifications: (o.notifications || []).map(n => ({ id: n.id })) }),
      cancel: async () => {},
      getPending: async () => ({ notifications: [] }),
      checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
      changeExactNotificationSetting: async () => {}
    },
    NoorSystem: { openBatterySettings: async () => {} }
  }
};
`;

(async () => {
  let tgt;
  for (let i = 0; i < 40; i++) { try { tgt = (await (await fetch('http://127.0.0.1:' + DBG + '/json')).json()).find(t => t.type === 'page'); if (tgt) break; } catch {} await sleep(250); }
  const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0, pend = {}, errs = [], reqs = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
    else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || 'exc');
    else if (d.method === 'Network.requestWillBeSent') reqs.push({ url: d.params.request.url, method: d.params.request.method });
  };
  const send = (method, params = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const ev = async e => {
    const r = (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result;
    if (r.exceptionDetails) console.log('  EVAL ERROR:', (r.exceptionDetails.exception && (r.exceptionDetails.exception.description || r.exceptionDetails.exception.value)) || r.exceptionDetails.text);
    return r.result.value;
  };
  const waitFor = async (expr, ms = 15000) => { const t0 = Date.now(); for (;;) { const v = await ev(expr); if (v) return v; if (Date.now() - t0 > ms) return v; await sleep(250); } };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 860, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTimezoneOverride', { timezoneId: 'Africa/Cairo' });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: MOCK });
  await send('Page.navigate', { url: 'http://localhost:' + PORT + '/index.html' }); await sleep(1200);
  await ev("localStorage.clear()"); await send('Page.reload'); await sleep(1800);

  check('الصفحة تحمل بدون أخطاء JS', errs.length === 0);
  if (errs.length) console.log('  errors:', errs.slice(0, 4).join(' | '));

  // ---- 1) القاموس: نصوص الميزات الجديدة في اللغتين
  check('نصوص البحث في القاموس العربي والإنجليزي', await ev("!!NoorText.DICT.ar['search.title'] && !!NoorText.DICT.en['search.title']"));
  check('نصوص التحميل في القاموس العربي والإنجليزي', await ev("!!NoorText.DICT.ar['audio.download'] && !!NoorText.DICT.en['audio.download']"));
  check('نصوص الويدجت في القاموس العربي والإنجليزي', await ev("!!NoorText.DICT.ar['settings.widget'] && !!NoorText.DICT.en['settings.widget']"));

  // ---- 2) بحث في كلمات القرآن
  await ev("document.querySelector('[data-tab=quran]').click()"); await sleep(600);
  check('حقل البحث في القرآن موجود وعنوانه من القاموس', /بحث/.test(await ev("document.querySelector('#qwLbl').textContent")));
  check('نتائج البحث مخفية قبل أي كتابة', await ev("document.querySelector('#qwResults').hidden") === true);
  check('قائمة السور ١١٤ سورة لسه زي ما هي', await ev("document.querySelectorAll('#surahList li').length") === 114);

  const t0 = Date.now();
  await ev("(()=>{const i=document.querySelector('#qwSearch');i.value='الصبر';i.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
  const built = await waitFor("(typeof QS!=='undefined' && !!QS.idx)", 25000);
  const ms = Date.now() - t0;
  check('فهرس البحث اتبنى من ملفات السور المحلية (في ' + ms + ' مللي)', !!built);
  await waitFor("document.querySelectorAll('#qwResults li').length > 0");
  check('نتائج «الصبر» ظهرت', await ev("document.querySelectorAll('#qwResults li').length") > 0);
  const head = await ev("(document.querySelector('#qwResults .rhead')||{}).textContent||''");
  check('عنوان النتائج فيه العدد وعدد السور: ' + head, /[٠-٩]/.test(head) && /سورة/.test(head));
  const first = await ev(`(()=>{const li=document.querySelector('#qwResults li');return JSON.stringify({s:+li.dataset.s,a:+li.dataset.a,name:li.querySelector('.rh b').textContent,ayah:li.querySelector('.rh small').textContent,mark:(li.querySelector('mark')||{}).textContent||'',rt:li.querySelector('.rt').textContent})})()`);
  const f = JSON.parse(first);
  check('كل نتيجة فيها اسم السورة ورقم الآية', f.s >= 1 && f.a >= 0 && f.name.length > 1 && /آية/.test(f.ayah));
  check('الكلمة المطابقة معلّمة <mark> جوه المقتطف: ' + f.mark, f.mark.length > 0);
  const sameCount = await ev(`JSON.stringify({a:searchQuran('الصبر').total,b:searchQuran('الصَّبْر').total,c:searchQuran('الصبر').surahs})`);
  const sc = JSON.parse(sameCount);
  check('البحث بيتجاهل التشكيل (نفس النتيجة بالحركات ومن غيرها: ' + sc.a + ')', sc.a === sc.b && sc.a >= 15);
  const hamza = await ev("JSON.stringify({x:searchQuran('امنوا').total,y:searchQuran('آمنوا').total})");
  const hz = JSON.parse(hamza);
  check('الهمزة بتتطبع (امنوا = آمنوا = ءامنوا): ' + hz.x, hz.x === hz.y && hz.x >= 200);
  const zakat = await ev("JSON.stringify({t:searchQuran('الزكاة').total,approx:searchQuran('الزكاة').items.filter(i=>i.tier===0).length})");
  const zk = JSON.parse(zakat);
  check('«الزكاة» بتلاقي الرسم العثماني «الزكوة» كتقريبي (عدد ' + zk.t + ')', zk.t >= 20 && zk.approx >= 20);
  const none = await ev("searchQuran('قققققققق').total");
  check('كلمة مش موجودة بترجع صفر', none === 0);

  // النص المعروض لازم يكون من الآية الأصلية بالحرف
  await ev("(()=>{const i=document.querySelector('#qwSearch');i.value='الرحمن';i.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
  await waitFor("document.querySelectorAll('#qwResults li').length > 0");
  const exact = await ev(`(async()=>{const li=document.querySelector('#qwResults li');const s=+li.dataset.s,a=+li.dataset.a;
    const txt=li.querySelector('.rt').textContent.replace(/^…/,'').replace(/…$/,'');
    const src=await (await fetch('data/q/'+s+'.json')).json();
    return JSON.stringify({ok:src[a].indexOf(txt)>=0,s:s,a:a})})()`);
  const ex = JSON.parse(exact);
  check('المقتطف مقتطع من نص الآية الأصلي بالحرف من غير أي تعديل (سورة ' + ex.s + ' آية ' + (ex.a + 1) + ')', ex.ok === true);

  // الضغط على نتيجة بيفتح القارئ على نفس الآية
  await ev("(()=>{const li=document.querySelector('#qwResults li');li.click();return true})()");
  const jumped = await waitFor("(!document.querySelector('#qReader').hidden && document.querySelector('#ay'+(" + f.a + ") ) && Q.cur===" + f.s + ")", 12000);
  check('الضغط على نتيجة بيفتح السورة الصح والآية موجودة', !!jumped);
  await sleep(500);
  check('الآية اللي اتبحث عنها معلّمة (flash) والشاشة اتنزلت لها', await ev("document.querySelector('#ay" + f.a + "').classList.contains('flash') || window.scrollY>0"));
  check('البحث اتقفل ورجعنا للقارئ', await ev("document.querySelector('#qList').hidden") === true);

  // ---- 3) تتبع الآية أثناء التلاوة
  await ev("document.querySelector('#qPlayAll').click()"); await sleep(1200);
  check('شريط «بيتلى الآن» بيظهر وقت التشغيل', await ev("document.querySelector('#qNow').hidden") === false);
  const nowTxt = await ev("document.querySelector('#qNowTxt').textContent");
  check('الشريط بيقول الآية اللي بتتلى: ' + nowTxt, /الآية|البسملة/.test(nowTxt));
  // البسملة بتتلى الأول (من غير آية)، وبعدها أول آية — بنقلّد نهاية الملف عشان ننتقل للآية
  await ev("Q.audio.dispatchEvent(new Event('ended'))"); await sleep(600);
  const playing = await ev("JSON.stringify({n:document.querySelectorAll('.ay.playing').length,id:(document.querySelector('.ay.playing')||{}).id||'',txt:document.querySelector('#qNowTxt').textContent})");
  const pl = JSON.parse(playing);
  check('الآية اللي بتتلى عليها كلاس playing وحدها (الآية: ' + pl.id + ' · ' + pl.txt + ')', pl.n === 1 && pl.id === 'ay0' && /الآية/.test(pl.txt));
  await ev("document.querySelector('#qStop').click()"); await sleep(300);
  check('زرار الإيقاف بيقفل الشريط ويشيل التحديد', (await ev("document.querySelector('#qNow').hidden")) === true && (await ev("document.querySelectorAll('.ay.playing').length")) === 0);

  // ---- 4) تحميل تلاوة السورة للأوفلاين
  await ev("document.querySelector('#qBack').click()"); await sleep(400);
  await ev("document.querySelector('#surahList li[data-n=\"112\"]').click()"); await sleep(1500);
  check('صف التحميل ظاهر في القارئ', await ev("!!document.querySelector('#qOffBtn') && document.querySelector('#qOffBtn').hidden===false"));
  const btnTxt = await ev("document.querySelector('#qOffBtn').textContent");
  check('زرار التحميل بنصه العربي: ' + btnTxt, /تحميل/.test(btnTxt));
  check('مكتوب الحجم التقديري قبل التحميل', /ميجا|كيلو/.test(await ev("document.querySelector('#qOffInfo').textContent")));
  await ev("document.querySelector('#qOffBtn').click()");
  const saved = await waitFor("(async()=>{try{const m=await offMeta(Q.reciter,112);return !!m}catch(e){return false}})()", 20000);
  check('تحميل تلاوة سورة الإخلاص خلص واتخزن على الجهاز', !!saved);
  const stored = await ev(`(async()=>{const db=await offOpen();return await new Promise(r=>{const t=db.transaction('files','readonly');const q=t.objectStore('files').getAllKeys();q.onsuccess=()=>r(q.result.filter(k=>k.indexOf('|112|')>=0).length)})})()`);
  check('عدد ملفات السورة على الجهاز = البسملة + ٤ آيات (اللي اتخزن: ' + stored + ')', stored === 5);
  const meta = await ev("(async()=>{const m=await offMeta(Q.reciter,112);return JSON.stringify({count:m.count,bytes:m.bytes>0})})()");
  const mt = JSON.parse(meta);
  check('بيانات التحميل متسجلة (عدد الملفات والحجم)', mt.count === 5 && mt.bytes === true);
  check('الزرار بقى «حذف التلاوة المحمّلة»', /حذف/.test(await ev("document.querySelector('#qOffBtn').textContent")));
  check('الحجم الحقيقي ظاهر بعد التحميل', /ميجا|كيلو/.test(await ev("document.querySelector('#qOffInfo').textContent")));
  const fetched = await ev("window.__audioFetches");
  check('الصوت اتحمّل من نفس مصدر التطبيق (everyayah.com) — عدد الطلبات: ' + fetched, fetched >= 5);

  // التشغيل بعد قطع الشبكة لازم يشتغل من الملفات المحلية
  await ev("window.__netFail = true");
  await ev("document.querySelector('[data-play=\"0\"]').click()"); await sleep(1200);
  const src = await ev("Q.audio.src");
  check('التشغيل بدون نت بيقرأ الملف من الجهاز (blob) مش من الشبكة: ' + src.slice(0, 12), /^blob:/.test(src));
  const loaded = await waitFor("(Q.audio.readyState>=1 || Q.audio.error) && JSON.stringify({r:Q.audio.readyState,e:Q.audio.error?Q.audio.error.code:null})", 4000);
  const ld = JSON.parse(loaded || '{}');
  check('الصوت المحلي بيتحمّل ويتشغّل فعلًا (CSP بيسمح بـblob: · readyState=' + ld.r + ')', ld.e === null && ld.r >= 1);
  await ev("document.querySelector('#qStop').click()");
  await ev("window.__netFail = false");

  // حذف التحميل
  await ev("document.querySelector('#qOffBtn').click()"); await sleep(1500);
  const afterDel = await ev(`(async()=>{const m=await offMeta(Q.reciter,112);const db=await offOpen();
    const n=await new Promise(r=>{const t=db.transaction('files','readonly');const q=t.objectStore('files').getAllKeys();q.onsuccess=()=>r(q.result.filter(k=>k.indexOf('|112|')>=0).length)});
    return JSON.stringify({meta:!!m,left:n})})()`);
  const ad = JSON.parse(afterDel);
  check('الحذف شال الملفات المحلية والبيانات', ad.meta === false && ad.left === 0);
  check('الزرار رجع «تحميل» تاني', /تحميل/.test(await ev("document.querySelector('#qOffBtn').textContent")));

  // ---- 4ب) خط المصحف العثماني (KFGQPC HAFS)
  check('خيار خط المصحف موجود في القارئ وعنوانه من القاموس', /خط/.test(await ev("document.querySelector('#mushafLbl').textContent")));
  check('الافتراضي هو خط التطبيق الحالي (مفيش تغيير لأي حد)', await ev("document.querySelector('#mushafSel').value") === '' && await ev("document.querySelector('#qAyahs').classList.contains('uthmani')") === false);
  const defFont = await ev("getComputedStyle(document.querySelector('#qAyahs .at')).fontFamily");
  check('النص الافتراضي بخط التطبيق الحالي: ' + defFont, /AmiriQuran/.test(defFont) && !/UthmanicHafs/.test(defFont));
  const faceOk = await ev("(async()=>{try{await document.fonts.load('16px UthmanicHafs');}catch(e){} return document.fonts.check('16px UthmanicHafs')})()");
  check('ملف خط المصحف العثماني موجود وبيتحمّل فعلًا', faceOk === true);
  await ev("(()=>{const s=document.querySelector('#mushafSel');s.value='uthmani';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
  await sleep(400);
  check('اختيار خط المصحف بيطبق على نص الآيات', await ev("document.querySelector('#qAyahs').classList.contains('uthmani')") === true);
  const um = await ev("(()=>{const el=document.querySelector('#qAyahs .at');const cs=getComputedStyle(el);return JSON.stringify({f:cs.fontFamily,lh:parseFloat(cs.lineHeight),fs:parseFloat(cs.fontSize)})})()");
  const u = JSON.parse(um);
  check('النص بقى بخط مجمع الملك فهد: ' + u.f, /UthmanicHafs/.test(u.f));
  check('المسافة بين السطور واسعة كفاية للحركات (نسبة ' + (u.lh / u.fs).toFixed(2) + ')', u.lh / u.fs >= 2.6);
  check('ملاحظة الترخيص ظاهرة مع الخط العثماني', await ev("document.querySelector('#mushafNote').hidden") === false && /KFGQPC|الملك فهد/.test(await ev("document.querySelector('#mushafNote').textContent")));
  await send('Page.reload'); await sleep(1800);
  await ev("document.querySelector('[data-tab=quran]').click()"); await sleep(600);
  await ev("document.querySelector('#surahList li[data-n=\"112\"]').click()"); await sleep(1500);
  check('اختيار الخط محفوظ بعد إعادة التشغيل', await ev("document.querySelector('#qAyahs').classList.contains('uthmani')") === true);
  await ev("(()=>{const s=document.querySelector('#mushafSel');s.value='';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
  await sleep(300);
  check('الرجوع للخط الافتراضي بيرجع النص زي الأول', await ev("document.querySelector('#qAyahs').classList.contains('uthmani')") === false);
  await ev("document.querySelector('#qBack').click()"); await sleep(400);

  // ---- 5) ويدجت الشاشة الرئيسية
  const wp = await ev("window.__widget.length ? window.__widget[window.__widget.length-1].json : ''");
  check('التطبيق بعت جدول المواقيت للويدجت', typeof wp === 'string' && wp.length > 50);
  const w = JSON.parse(wp || '{}');
  check('الجدول فيه الصلوات الخمس لأيام قدام (عدد ' + (w.items || []).length + ')', Array.isArray(w.items) && w.items.length >= 25 && w.items.length <= 35);
  check('كل صلاة فيها الاسم العربي والوقت وطابع زمني في المستقبل', (w.items || []).every(i => i.name && /[\u0600-\u06FF]/.test(i.name) && i.at > Date.now() && typeof i.label === 'string' && i.label.length > 0));
  check('الجدول مرتب بالوقت', (w.items || []).every((i, k, arr) => k === 0 || arr[k - 1].at <= i.at));
  check('أسماء الصلوات زي التطبيق', (w.items || []).slice(0, 5).every(i => ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'].includes(i.name)));
  check('الجدول فيه المدينة', typeof w.city === 'string' && w.city.length > 0);
  check('الجدول فيه ٧ أيام بس (مش أكتر) ', w.days === 7 && (w.items || []).length <= 35 && new Set(w.items.map(i => new Date(i.at).getDate())).size >= 6);
  const nextName = await ev("document.querySelector('#nextName').textContent");
  check('أول صلاة في الويدجت هي نفس الصلاة القادمة في الشاشة: ' + nextName, (w.items || [])[0].name === nextName);
  // تغيير المدينة لازم يبعت جدول جديد
  const beforeW = await ev("window.__widget.length");
  await ev("(()=>{const s=document.querySelector('#citySel');s.value='7';s.dispatchEvent(new Event('change'))})()"); await sleep(900);
  check('تغيير المدينة بيحدّث الويدجت', await ev("window.__widget.length") > beforeW);
  const w2 = JSON.parse(await ev("window.__widget[window.__widget.length-1].json"));
  check('المدينة الجديدة وصلت للويدجت: ' + w2.city, w2.city === 'الرياض' && w2.items.length >= 25);
  check('شرح الويدجت ظاهر في الإعدادات جوه التطبيق', await ev("(()=>{document.querySelector('[data-tab=settings]').click();return document.querySelector('#widgetNote').hidden===false && /ويدجت/.test(document.querySelector('#widgetNote').textContent)})()"));

  // ---- 6) مفيش إرسال لأي سيرفر ولا طلبات غير GET
  const posts = reqs.filter(r => r.method !== 'GET' && !/cloudflareinsights\.com/.test(r.url));
  check('مفيش أي طلب غير GET طول الجلسة: ' + posts.map(r => r.method + ' ' + r.url).slice(0, 3).join(', '), posts.length === 0);
  const external = reqs.filter(r => !/^(http:\/\/localhost:|data:|blob:)/.test(r.url) && !/el3mmeso\.github\.io\/noor\/version\.json|cloudflareinsights\.com|everyayah\.com/.test(r.url));
  check('مفيش اتصال بأي دومين غير المعروف (المخالف: ' + external.map(r => r.url).slice(0, 3).join(', ') + ')', external.length === 0);

  check('مفيش أخطاء JS في النهاية', errs.length === 0);
  if (errs.length) console.log('  errors:', errs.slice(0, 5).join(' | '));

  const fails = results.filter(r => r[0] === 'FAIL').length;
  console.log('\n' + (results.length - fails) + '/' + results.length + ' نجح');
  try { ws.close(); } catch {}
  chrome.kill(); srv.close();
  process.exit(fails ? 1 : 0);
})();
