// اختبارات المتصفح للتعديلات الجديدة (تُشغَّل بعد e2e.js بنفس الطريقة)
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{let f=path.join(__dirname,'..','web',q.url.split('?')[0]==='/'?'index.html':q.url.split('?')[0]);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':(types[path.extname(f)]||'text/plain')+'; charset=utf-8'});r.end(d);}})}).listen(8766);
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=9334','--user-data-dir='+require('os').tmpdir()+'/cprof2-'+process.pid,'--lang=ar','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let results=[];const check=(n,c)=>{results.push([c?'PASS':'FAIL',n]);console.log(c?'✓':'✗',n)};
(async()=>{
 let tgt;for(let i=0;i<40;i++){try{tgt=(await (await fetch('http://127.0.0.1:9334/json')).json()).find(t=>t.type==='page');if(tgt)break}catch{}await sleep(250)}
 const ws=new WebSocket(tgt.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0,pend={},errs=[];ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}else if(d.method==='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description||'exc')};
 const send=(m,p={})=>new Promise(r=>{pend[++id]=r;ws.send(JSON.stringify({id,method:m,params:p}))});
 const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.result.exceptionDetails)throw new Error(r.result.exceptionDetails.text+' '+(r.result.exceptionDetails.exception?.description||''));return r.result.result.value};
 const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(__dirname,'..','screenshots',n+'.png'),Buffer.from(r.result.data,'base64'))};
 await send('Runtime.enable');await send('Page.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:2,mobile:true});
 await send('Emulation.setTimezoneOverride',{timezoneId:'Africa/Cairo'});
 await send('Page.navigate',{url:'http://localhost:8766/index.html'});await sleep(1200);await ev("localStorage.clear()");await send('Page.reload');await sleep(1500);

 // الشروق مش صلاة
 check('قائمة الصلوات القادمة بدون شروق',await ev("schedule(new Date()).every(x=>x.k!=='sunrise')")===true);
 check('الشروق مش ظاهر كـ«الصلاة القادمة»',await ev("document.querySelector('#nextName').textContent")!=='الشروق');
 check('الشروق لسه ظاهر في جدول الأوقات',await ev("!!document.querySelector('#times li[data-k=sunrise]')")===true);
 // لندن صيفًا
 check('لندن 21 يونيو: مفيش --:-- (قاعدة سُبع الليل)',await ev("(()=>{const r=Prayer.compute(new Date(2026,5,21),51.5074,-0.1278,1,{method:'mwl'});return !isNaN(r.fajr)&&!isNaN(r.isha)&&r.highLat})()")===true);
 // الطريقة تتبع المدينة
 await ev("(()=>{const s=document.querySelector('#citySel');s.value='5';s.dispatchEvent(new Event('change'))})()");await sleep(200);
 check('اختيار مكة بيغيّر الطريقة لأم القرى',await ev("S.method")==='makkah');
 check('مكة: العشاء 90 دقيقة بعد المغرب في يوم مش رمضان',await ev("(()=>{const {t}=timesFor(new Date(2027,0,15,12));return Math.round((t.isha-t.maghrib)*60)})()")===90);
 check('مفيش دقيقة مخفية في الظهر',await ev("(()=>{const {t}=timesFor(new Date());const r=Prayer.compute(new Date(),21.4225,39.8262,3,{method:'makkah'});return Math.abs(t.dhuhr-r.dhuhr)<1e-9})()")===true);
 await ev("(()=>{const s=document.querySelector('#citySel');s.value='0';s.dispatchEvent(new Event('change'))})()");await sleep(200);
 // أيقونات
 check('كل تاب عنده أيقونة SVG',await ev("[...document.querySelectorAll('nav button')].every(b=>b.querySelector('svg'))")===true);
 check('الكعبة أيقونة مش مربع أسود',await ev("!!document.querySelector('.kaaba svg')")===true);
 // الموقع
 await ev("saveGeo({coords:{latitude:30.04441234,longitude:31.23571234}})");await sleep(200);
 check('الموقع متخزن مقرَّب لخانتين',await ev("S.geo.lat===30.04&&S.geo.lon===31.24")===true);
 check('الموقع معاه وقت حفظ',await ev("typeof S.geo.at==='number'&&Date.now()-S.geo.at<60000")===true);
 await ev("document.querySelector('#geoClear').click()");await sleep(200);
 check('زر مسح الموقع شغال',await ev("S.geo===null")===true);
 // يوم الأذكار محلي
 check('مفتاح يوم الأذكار محلي مش UTC',await ev("todayKey()===new Date().toLocaleDateString('en-CA')")===true);
 // روابط الأقسام وزر الرجوع
 await ev("document.querySelector('[data-tab=adhkar]').click()");await sleep(200);
 check('رابط القسم في العنوان',await ev("location.hash")==='#adhkar');
 await ev("history.back()");await sleep(400);
 check('زر الرجوع بيرجع جوه الموقع',await ev("document.querySelector('.tab.active').id")==='home');
 // شريط التحديث
 check('شريط التحديث بيظهر لو النسخة أحدث',await ev("(async()=>{const of=window.fetch;window.fetch=async()=>({ok:true,json:async()=>({version:'9.9.9',versionCode:99,downloadPage:'download.html'})});await checkUpdate();window.fetch=of;return !document.querySelector('#updateBar').hidden})()")===true);
 await shot('10-update-bar');
 // البحث بالأرقام العربية
 await ev("(()=>{document.querySelector('[data-tab=quran]').click();const el=document.querySelector('#qSearch');el.value='١١٢';el.dispatchEvent(new Event('input',{bubbles:true}));return true})()");await sleep(300);
 const srchCount=await ev("document.querySelectorAll('#surahList li').length");console.log('   search count =',srchCount,'value=',await ev("document.querySelector('#qSearch').value"));
 check('البحث بالأرقام العربية ١١٢ يلاقي سورة واحدة',srchCount===1);
 await ev("(()=>{const el=document.querySelector('#qSearch');el.value='';el.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
 // أوفلاين: رسالة + إعادة محاولة
 check('سورة مش محمّلة أوفلاين: رسالة وزر إعادة محاولة',await ev("(async()=>{const of=window.fetch;window.fetch=async()=>{throw new Error('offline')};await openSurah(50);window.fetch=of;const m=document.querySelector('#qMsg');return !m.hidden&&/مش قادر/.test(m.textContent)&&!!m.querySelector('button')})()")===true);
 await shot('11-offline-message');
 // صفحات الخصوصية والتغييرات والتحميل
 await send('Page.navigate',{url:'http://localhost:8766/privacy.html'});await sleep(700);
 check('صفحة الخصوصية بتقول إن التحليلات مش جوه التطبيق',await ev("document.body.innerText").then(t=>/جوه التطبيق مفيش أي تحليلات/.test(t)&&!/جوه تطبيق أندرويد/.test(t)));
 await send('Page.navigate',{url:'http://localhost:8766/download.html'});await sleep(800);
 const dt=await ev("document.body.innerText");
 const pub=JSON.parse(fs.readFileSync(path.join(__dirname,'..','web','version.json'),'utf8'));
 check('صفحة التحميل فيها بصمة الملف الصح',dt.includes(pub.sha256));
 check('صفحة التحميل فيها الإصدار والحجم وأقل أندرويد وبصمة الشهادة',dt.includes(pub.version)&&dt.includes(Number(pub.sizeBytes).toLocaleString('en-US'))&&dt.includes(pub.minAndroid)&&dt.includes(pub.signingCertSha256.slice(0,11)));
 check('خطوات التثبيت مرقّمة بـcounter مش علامة RTL الافتراضية',await ev("(()=>{const r=[...document.styleSheets[0].cssRules];return r.some(x=>x.selectorText==='ol.steps li::before'&&/counter\\(s\\)/.test(x.style.content))&&r.some(x=>x.selectorText==='ol.steps'&&/counter-reset/.test(x.cssText))})()")===true);
 await shot('12-download');
 await send('Page.navigate',{url:'http://localhost:8766/index.html'});await sleep(900);
 check('لا أخطاء JS في النهاية',errs.length===0);if(errs.length)console.log(errs);
 fs.writeFileSync('/tmp/e2e-fixes.txt',results.map(r=>r.join(' ')).join('\n'));
 chrome.kill();srv.close();process.exit(results.some(r=>r[0]==='FAIL')?1:0);
})();
