// اختبارات الميزات الجديدة (الدفعة أ): ما قبل الأذان، عدّاد الإقامة، آخر موضع، الوضع الليلي،
// وصور المشاركة (مواقيت/آية/ذكر). نفس طريقة باقي الاختبارات: Chrome بلا واجهة + CDP.
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const PORT = 8767, DBG = 9335;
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
window.__log = { channels: [], deleted: [], scheduled: [], cancelled: [] };
window.__pending = [];
window.__perm = 'granted';
window.__exact = 'granted';
window.__shared = [];
const apply = () => { window.__pending = (window.__log.scheduled[window.__log.scheduled.length - 1] || []).map(n => ({ id: n.id, schedule: { at: n.schedule.at } })); };
window.Capacitor = {
  isNativePlatform: () => true,
  Plugins: {
    LocalNotifications: {
      checkPermissions: async () => ({ display: window.__perm }),
      requestPermissions: async () => ({ display: window.__perm }),
      createChannel: async o => { window.__log.channels.push(o); },
      deleteChannel: async o => { window.__log.deleted.push(o.id); },
      schedule: async o => { window.__log.scheduled.push(o.notifications); apply(); return { notifications: o.notifications.map(n => ({ id: n.id })) }; },
      cancel: async o => { window.__log.cancelled.push(o.notifications.map(n => n.id)); window.__pending = window.__pending.filter(n => !o.notifications.some(x => x.id === n.id)); },
      getPending: async () => ({ notifications: window.__pending }),
      checkExactNotificationSetting: async () => ({ exact_alarm: window.__exact }),
      changeExactNotificationSetting: async () => {}
    },
    NoorSystem: {
      openBatterySettings: async () => {},
      // صوت الأذان في التطبيق بيتقرا من res/raw عن طريق نسخة في الكاش، مش من أصول الويب
      adhanUri: async o => { (window.__log.adhan = window.__log.adhan || []).push(o.name); return { uri: 'file:///data/user/0/com.el3mmmesoo.noor/cache/adhan/' + o.name + '.mp3' }; }
    }
  },
  convertFileSrc: u => 'https://localhost/_capacitor_file_' + String(u).replace('file://', '')
};
// share sheet النظام: بنسجل اللي بيتسلم بدل ما نفتح حاجة
Object.defineProperty(navigator, 'canShare', { value: d => !!(d && d.files && d.files.length), configurable: true });
Object.defineProperty(navigator, 'share', { value: async d => { window.__shared.push({ title: d.title || '', files: (d.files || []).map(f => ({ name: f.name, type: f.type, size: f.size })) }); }, configurable: true });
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
    if (r.exceptionDetails) { console.log('  EVAL ERROR:', (r.exceptionDetails.exception && (r.exceptionDetails.exception.description || r.exceptionDetails.exception.value)) || r.exceptionDetails.text); }
    return r.result.value;
  };
  const waitFor = async (expr, ms = 6000) => { const t0 = Date.now(); for (;;) { const v = await ev(expr); if (v) return v; if (Date.now() - t0 > ms) return v; await sleep(250); } };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 860, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTimezoneOverride', { timezoneId: 'Africa/Cairo' });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: MOCK });
  await send('Page.navigate', { url: 'http://localhost:' + PORT + '/index.html' }); await sleep(1200);
  await ev("localStorage.clear()"); await send('Page.reload'); await sleep(1600);

  check('الصفحة تحمل بدون أخطاء JS', errs.length === 0);
  if (errs.length) console.log('  errors:', errs.slice(0, 4).join(' | '));

  // ---- 1) القاموس
  check('القاموس محمّل في الصفحة (عربي وإنجليزي)', await ev("!!window.NoorText && NoorText.langs.length===2"));
  check('النص الافتراضي عربي', (await ev("NoorText.t('settings.iqama')")).includes('الإقامة'));
  check('نفس المفتاح بالإنجليزي موجود', (await ev("NoorText.t('settings.iqama',null,'en')")).includes('Iqama'));

  // ---- 2) الوضع الليلي
  check('المظهر الافتراضي هو شكل التطبيق الحالي (نهاري مش أسود)', await ev("document.documentElement.dataset.theme") === 'day');
  check('الخيارات التلاتة موجودة: حسب النظام/نهاري/ليلي', (await ev("[...document.querySelectorAll('#themeSel option')].map(o=>o.value).join(',')")) === 'system,day,night');
  const bgDefault = await ev("getComputedStyle(document.body).backgroundImage");
  check('الشكل الافتراضي مش أسود (زي التطبيق الحالي)', !/rgb\(0, 0, 0\)/.test(bgDefault));
  const bgDay = await ev("(()=>{document.documentElement.dataset.theme='day';return getComputedStyle(document.body).backgroundImage})()");
  const bgNight = await ev("(()=>{document.documentElement.dataset.theme='night';return getComputedStyle(document.body).backgroundImage})()");
  check('الوضع الليلي بيغيّر خلفية الشاشة فعلًا', bgDay !== bgNight && /rgb\(0, 0, 0\)/.test(bgNight));
  await ev("document.documentElement.dataset.theme='system'");
  await ev("(()=>{const s=document.querySelector('#themeSel');s.value='night';s.dispatchEvent(new Event('change'))})()");
  await sleep(200);
  check('اختيار ليلي يدويًا بيتطبق فورًا', await ev("document.documentElement.dataset.theme") === 'night');
  await send('Page.reload'); await sleep(1500);
  check('اختيار المظهر محفوظ بعد إعادة التشغيل', await ev("document.documentElement.dataset.theme") === 'night');
  await ev("(()=>{const s=document.querySelector('#themeSel');s.value='system';s.dispatchEvent(new Event('change'))})()");

  // ---- 3) تنبيه ما قبل الأذان: صف واحد على قناة noor-prayer-soon (معرّفات ثابتة من إصلاح التنبيهات)
  check('صف تنبيه ما قبل الأذان موجود ومقفول افتراضيًا', await ev("!!document.querySelector('#preAdhanChk') && document.querySelector('#preAdhanChk').checked===false"));
  check('المدة قابلة للاختيار (١٠ أو ٢٠ دقيقة) والافتراضي ١٠', (await ev("[...document.querySelectorAll('#preAdhanSel option')].map(o=>o.value).join(',')")) === '10,20' && (await ev("document.querySelector('#preAdhanSel').value")) === '10');
  check('مفيش صف تاني لما قبل الأذان (عشان محدش ياخد تنبيهين لنفس الصلاة)', await ev("!document.querySelector('#pre10Chk') && !document.querySelector('#pre20Chk')"));
  check('مفيش قناة اتعملت قبل التفعيل', await ev("window.__log.channels.length") === 0);

  await ev("document.querySelector('#soundChk').click()");
  await ev("document.querySelector('#notifyChk').click()");
  await ev("document.querySelector('#preAdhanChk').click()");
  await sleep(1200);
  const soonCh = await ev("JSON.stringify(window.__log.channels.filter(c=>c.id==='noor-prayer-soon'))");
  check('قناة ما قبل الأذان لوحدها بأهمية ٣ وصوت نغمة قصيرة', /noor-prayer-soon/.test(soonCh) && /"importance":3/.test(soonCh) && /noor_tone/.test(soonCh));
  const prayerCh = await ev("JSON.stringify(window.__log.channels.filter(c=>/^noor-prayer-/.test(c.id) && c.id!=='noor-prayer-soon'))");
  check('قناة وقت الصلاة فضلت زي ما هي (صوت المؤذن)', /noor-prayer-adhan3/.test(prayerCh) && /"sound":"adhan3"/.test(prayerCh));
  const preInfo = await ev(`(()=>{const b=window.__log.scheduled[window.__log.scheduled.length-1]||[];
    const day=new Date(Date.now()+864e5), tt=timesFor(day), fajr=toInstant(day,tt.t.fajr,tt.tz).getTime();
    const pre=b.filter(n=>n.channelId==='noor-prayer-soon');
    const pray=b.filter(n=>n.channelId&&/^noor-prayer-/.test(n.channelId)&&n.channelId!=='noor-prayer-soon');
    const hit=pre.some(n=>Math.abs(new Date(n.schedule.at).getTime()-(fajr-600000))<60000);
    const allPre=pre.every(n=>n.sound==='noor_tone'&&n.autoCancel===true);
    return JSON.stringify({pre:pre.length,pray:pray.length,hit:hit,allPre:allPre,sample:(pre[0]||{}).title||'',body:(pre[0]||{}).body||''});})()`);
  const pi = JSON.parse(preInfo);
  check('تنبيهات ما قبل الأذان مجدولة على قناتها (عدد ' + pi.pre + ')', pi.pre >= 100 && pi.allPre);
  check('تنبيه الفجر موجود قبل أذان بكرة بـ١٠ دقايق بالظبط', pi.hit === true);
  check('تنبيهات وقت الصلاة لسه مجدولة زي الأول (عدد ' + pi.pray + ')', pi.pray >= 140);
  check('تنبيه ما قبل الأذان فيه اسم الصلاة والدقايق: ' + pi.sample + ' · ' + pi.body, /الفجر|الظهر|العصر|المغرب|العشاء/.test(pi.sample) && /10|١٠/.test(pi.body));
  await ev("window.__log.scheduled=[]; (()=>{const s=document.querySelector('#preAdhanSel');s.value='20';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
  await sleep(1200);
  const p20 = JSON.parse(await ev(`(()=>{const b=window.__log.scheduled[window.__log.scheduled.length-1]||[];
    const day=new Date(Date.now()+864e5), tt=timesFor(day), fajr=toInstant(day,tt.t.fajr,tt.tz).getTime();
    const pre=b.filter(n=>n.channelId==='noor-prayer-soon');
    return JSON.stringify({n:pre.length,
      hit20:pre.some(n=>Math.abs(new Date(n.schedule.at).getTime()-(fajr-1200000))<60000),
      hit10:pre.some(n=>Math.abs(new Date(n.schedule.at).getTime()-(fajr-600000))<60000)});})()`));
  check('اختيار ٢٠ دقيقة بينقل التنبيه ل٢٠ ومفيش تنبيه ١٠ فاضل لنفس الصلاة', p20.hit20 === true && p20.hit10 === false);
  await ev("(()=>{const s=document.querySelector('#preAdhanSel');s.value='10';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
  await sleep(600);

  // ---- 4) عدّاد الإقامة
  await ev("document.querySelector('#iqamaChk').click()"); await sleep(900);
  const iqCh = await ev("JSON.stringify(window.__log.channels.filter(c=>c.id==='noor-iqama'))");
  check('قناة عدّاد الإقامة اتعملت لوحدها', /noor-iqama/.test(iqCh) && /noor_tone/.test(iqCh));
  const iqInfo = await ev(`(()=>{const b=window.__log.scheduled.at(-1)||[];const iq=b.filter(n=>n.channelId==='noor-iqama');
    const day=new Date(Date.now()+864e5);const {t,tz}=timesFor(day);const dh=toInstant(day,t.dhuhr,tz).getTime();
    return JSON.stringify({n:iq.length,hit:iq.some(n=>Math.abs(new Date(n.schedule.at).getTime()-(dh+10*60000))<60000),sample:(iq[0]||{}).title||''})})()`);
  const ii = JSON.parse(iqInfo);
  check('تنبيه الإقامة مجدول بعد الأذان بدقايق الصلاة (عدد ' + ii.n + '، واحد لكل يوم)', ii.n >= 25 && ii.hit);
  const st = await ev(`(()=>{S.iqama=true;S.iqamaMin.dhuhr=12;const day=new Date();const {t,tz}=timesFor(day);const dh=toInstant(day,t.dhuhr,tz);
    const s=iqamaState(new Date(dh.getTime()+5*60000));renderIqama(new Date(dh.getTime()+5*60000));
    const el=document.querySelector('#iqamaCard');
    return JSON.stringify({left:s?s.left:null,mins:s?s.mins:null,shown:!el.hidden,txt:document.querySelector('#iqamaLeft').textContent})})()`);
  const si = JSON.parse(st);
  check('العدّاد بيحسب الوقت الباقي للإقامة صح (12 دقيقة، بعد 5)', si.mins === 12 && si.left === 420);
  check('العدّاد ظاهر في الشاشة الرئيسية بالدقايق والثواني', si.shown === true && /^\d\d:\d\d$/.test(si.txt));
  const st2 = await ev(`(()=>{const day=new Date();const {t,tz}=timesFor(day);const dh=toInstant(day,t.dhuhr,tz);return JSON.stringify({after:iqamaState(new Date(dh.getTime()+13*60000))})})()`);
  check('العدّاد بيختفي بعد انتهاء دقايق الإقامة', JSON.parse(st2).after === null);
  await ev("S.iqama=false;document.querySelector('#iqamaChk').click();document.querySelector('#iqamaChk').click();renderIqama(new Date())");

  // ---- 5) آخر موضع في القراءة
  await ev("localStorage.removeItem('noor.readPos')");
  await ev("document.querySelector('[data-tab=quran]').click()"); await sleep(600);
  check('مفيش زر متابعة قبل أي قراءة', await ev("document.querySelector('#qResumeList').hidden") === true);
  await ev("document.querySelector('#surahList li[data-n=\"2\"]').click()"); await sleep(1400);
  await ev("window.scrollTo(0, 3000)"); await sleep(900);
  const pos = await ev("localStorage.getItem('noor.readPos')");
  check('الموضع بيتسجل مع القراءة (سورة ٢)', !!pos && JSON.parse(pos).surah === 2 && JSON.parse(pos).ayah > 0);
  await ev("document.querySelector('#qBack').click()"); await sleep(400);
  check('قائمة السور بتعرض «متابعة من آخر موضع»', await ev("document.querySelector('#qResumeList').hidden") === false);
  await send('Page.reload'); await sleep(1600);
  await ev("document.querySelector('[data-tab=quran]').click()"); await sleep(800);
  await waitFor("!!document.querySelector('#qResumeBtn')");
  const btn = await ev("document.querySelector('#qResumeBtn')?document.querySelector('#qResumeBtn').textContent:''");
  check('زر المتابعة بيفضل بعد إعادة التشغيل وفيه اسم السورة: ' + btn, btn.includes('متابعة') && /بَ?قَ?رَ?ة/.test(btn));
  await ev("document.querySelector('#qResumeBtn').click()");
  const opened = await waitFor("(!document.querySelector('#qReader').hidden && /بَ?قَ?رَ?ة/.test(document.querySelector('#qTitle').textContent))", 8000);
  check('المتابعة بتفتح نفس السورة', !!opened);
  check('شريط «كنت وقفت عند الآية» ظاهر', await ev("document.querySelector('#qResume').hidden") === false);
  await ev("document.querySelector('#qResumeGo').click()"); await sleep(600);
  check('زرار الروح للآية بينزّل الشاشة على الموضع', await ev("window.scrollY") > 100);

  // ---- 6) مشاركة مواقيت اليوم كصورة
  const card = await ev(`(async()=>{await NoorShare.ready();const now=new Date();const {p,t}=timesFor(now);
    const c=NoorShare.prayerCard({city:p.name,hijri:hijriText(now),greg:gregText(now),rows:PRAYERS.map(k=>({name:NAMES[k],time:Prayer.fmt(t[k],S.h12)})),method:Prayer.METHODS[S.method].name});
    const g=c.getContext('2d');const px=(x,y)=>Array.from(g.getImageData(x,y,1,1).data).join(',');
    return JSON.stringify({w:c.width,h:c.height,len:c.toDataURL('image/png').length,c1:px(20,20),c2:px(540,700),c3:px(540,300)})})()`);
  const cd = JSON.parse(card);
  check('كارت المواقيت ١٠٨٠×١٣٥٠', cd.w === 1080 && cd.h === 1350);
  check('الكارت فيه رسم فعلي مش صورة فاضية', cd.len > 20000 && cd.c1 !== cd.c2 && cd.c2 !== cd.c3);
  await ev("document.querySelector('#shareTimesBtn').click()"); await sleep(1200);
  const sh1 = await ev("JSON.stringify(window.__shared)");
  check('زر المشاركة بيسلّم صورة PNG لـshare sheet النظام', /"type":"image\/png"/.test(sh1) && /\.png"/.test(sh1));
  check('نص الزر من القاموس العربي', (await ev("document.querySelector('#shareTimesBtn').textContent")).includes('مواقيت'));

  // ---- 7) مشاركة آية
  await ev("window.__shared.length=0");
  await ev("document.querySelector('[data-share=\"0\"]').click()"); await sleep(1000);
  const sh2 = await ev("JSON.stringify(window.__shared)");
  check('مشاركة الآية بتسلّم صورة PNG', /"type":"image\/png"/.test(sh2) && /noor-ayah-2-1\.png/.test(sh2));

  // ---- 8) مشاركة ذكر
  await ev("window.__shared.length=0");
  await ev("document.querySelector('[data-tab=adhkar]').click()"); await sleep(300);
  await ev("document.querySelector('#adhkarList .dhikr .shr').click()"); await sleep(1000);
  const sh3 = await ev("JSON.stringify(window.__shared)");
  check('مشاركة الذكر بتسلّم صورة PNG', /"type":"image\/png"/.test(sh3) && /noor-dhikr/.test(sh3));
  const dcard = await ev(`(()=>{const it=ADHKAR.morning.items[0];const c=NoorShare.dhikrCard({text:it.t,source:it.s,count:it.n});
    return JSON.stringify({w:c.width,h:c.height,len:c.toDataURL('image/png').length})})()`);
  const dc = JSON.parse(dcard);
  check('كارت الذكر فيه النص والعزو (١٠٨٠×١٣٥٠ ورسم فعلي)', dc.w === 1080 && dc.h === 1350 && dc.len > 20000);

  // ---- 9) صوت الأذان جوه التطبيق: نسخة واحدة في res/raw عن طريق الإضافة (مش أصول الويب)
  await ev("window.__log.adhan=[]; S.adhan='audio/adhan3.mp3'");
  const a1 = await ev(`(async()=>{ await playAdhan(); return JSON.stringify({src: adhanAudio && adhanAudio.src, asked: window.__log.adhan}); })()`);
  const A1 = JSON.parse(a1);
  check('التطبيق بيطلب ملف الأذان من الإضافة باسمه في res/raw: ' + A1.asked, (A1.asked || []).includes('adhan3'));
  check('الصوت بيتشغّل من مسار الكاش مش من أصول الويب', /_capacitor_file_.*adhan\/adhan3\.mp3/.test(A1.src || '') && !/\/audio\/adhan3\.mp3$/.test(A1.src || ''));
  const a2 = await ev(`(async()=>{ S.adhan='audio/adhan1.mp3'; await playAdhan(); return JSON.stringify({src: adhanAudio && adhanAudio.src, asked: window.__log.adhan}); })()`);
  const A2 = JSON.parse(a2);
  check('تغيير المؤذن بيغيّر الملف المطلوب من res/raw', (A2.asked || []).includes('adhan1') && /adhan1\.mp3/.test(A2.src || ''));
  const a3 = await ev(`(async()=>{ Capacitor.isNativePlatform = () => false; S.adhan='audio/adhan1.mp3'; await playAdhan(); return adhanAudio && adhanAudio.src; })()`);
  check('على المتصفح الملف المجمّع زي ما هو (الموقع ما اتغيرش)', /\/audio\/adhan1\.mp3$/.test(a3 || ''));
  await ev("Capacitor.isNativePlatform = () => true");

  // ---- 10) مفيش أي إرسال لأي سيرفر
  const posts = reqs.filter(r => r.method !== 'GET' && !/cloudflareinsights\.com/.test(r.url));
  check('مفيش أي طلب غير GET طول الجلسة (مفيش رفع صور أو نصوص): ' + posts.map(r => r.method + ' ' + r.url).slice(0, 3).join(', '), posts.length === 0);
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
