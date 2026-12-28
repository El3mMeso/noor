// فحوصات نسخة التطبيق: التحليلات بتتشال من الأصول المحزومة، وأيقونة التنبيه موجودة فعلاً،
// والإصدارات متسقة. مفيش متصفح هنا؛ الملف ده بيتشغل بـnode لوحده.
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const W = path.join(ROOT, 'web');
let n = 0;
const ok = (c, m) => { if (!c) { console.log('✗', m); process.exitCode = 1; } else console.log('✓', m); n++; };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

// ---- 1) سكربت شيل التحليلات
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'noor-assets-'));
for (const f of ['index.html', 'download.html', 'privacy.html', 'changelog.html', 'app.js', 'quran.js']) {
  fs.copyFileSync(path.join(W, f), path.join(tmp, f));
}
const before = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
ok(before.includes('cloudflareinsights'), 'نسخة الويب فيها كود التحليلات قبل التنظيف (الموقع بيفضل فيه)');
const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'app-assets.mjs'), tmp], { encoding: 'utf8' });
ok(/نظّفت/.test(out), 'السكربت بيقول إنه نظّف ملفات');
const after = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
ok(!after.includes('cloudflareinsights'), 'index.html جوه التطبيق مبقى فيه أي ذكر للتحليلات');
ok(!fs.readFileSync(path.join(tmp, 'download.html'), 'utf8').includes('cloudflareinsights'), 'download.html جوه التطبيق نضيف كمان');
const left = fs.readdirSync(tmp).filter(f => fs.readFileSync(path.join(tmp, f), 'utf8').includes('cloudflareinsights'));
ok(left.length === 0, 'مفيش أي ملف في أصول التطبيق فيه أثر للتحليلات');
ok(/default-src 'self'/.test(after), 'سياسة المحتوى (CSP) فضلت موجودة بعد التنظيف');
ok(!/static\.cloudflareinsights\.com/.test(after), 'نطاق التحليلات اتشال من CSP كمان');
// السكربت بيفشل لو الأثر فضل
fs.writeFileSync(path.join(tmp, 'extra.html'), '<script src="https://static.cloudflareinsights.com/x.js"></script>');
let threw = false;
try { execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'app-assets.mjs'), tmp], { encoding: 'utf8' }); } catch (e) { threw = true; }
ok(threw === false, 'السكربت بينضف حتى الملف الجديد اللي فيه أثر');
fs.writeFileSync(path.join(tmp, 'bad.bin'), 'cloudflareinsights');
threw = false;
try { execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'app-assets.mjs'), tmp], { encoding: 'utf8' }); } catch (e) { threw = true; }
ok(threw === true, 'لو الأثر فضل في ملف مش نصي السكربت بيفشل بدل ما يعدي بصمت');

// ---- 2) الموقع لسه فيه التحليلات
ok(read('web/index.html').includes('cloudflareinsights'), 'صفحة الموقع لسه فيها التحليلات');
ok(read('web/download.html').includes('cloudflareinsights'), 'صفحة التحميل لسه فيها التحليلات');
ok(/بيتشال من نسخة الويب/.test(read('web/privacy.html')) && /مفيش أي تحليلات/.test(read('web/privacy.html')), 'سياسة الخصوصية بتقول إن التحليلات على الموقع بس ومش جوه التطبيق');

// ---- 3) البناء بيركّب السكربت بعد cap sync، والاختبارين داخلين في CI
const ci = read('.github/workflows/build.yml');
ok(/cap sync android\n[\s\S]{0,120}scripts\/app-assets\.mjs/.test(ci), 'خطوة التنظيف بعد cap sync في build.yml');
ok(/tests\/app-assets\.test\.js/.test(ci), 'اختبار الأصول داخل في CI');
ok(/tests\/fixes-1\.1\.6\.test\.js/.test(ci), 'اختبار الإصلاحات داخل في CI');

// ---- 4) أيقونة التنبيه
const cfg = JSON.parse(read('native/capacitor.config.json'));
const icon = cfg.plugins.LocalNotifications.smallIcon;
ok(icon === 'ic_stat_noor', 'الإعداد بيشاور على ic_stat_noor');
const iconPath = path.join(ROOT, 'native/android/app/src/main/res/drawable', icon + '.xml');
ok(fs.existsSync(iconPath), 'ملف الأيقونة موجود في res/drawable');
const xml = fs.readFileSync(iconPath, 'utf8');
ok(/android:width="24dp"/.test(xml) && /android:height="24dp"/.test(xml), 'الأيقونة ٢٤dp');
ok(/viewportWidth="24"/.test(xml) && /viewportHeight="24"/.test(xml), 'شبكة الأيقونة ٢٤×٢٤');
ok(/#FFFFFFFF/.test(xml), 'الأيقونة بيضاء (أيقونة تنبيه أندرويد)');
ok(!/ic_stat_icon_config_sample/.test(read('native/capacitor.config.json')), 'اسم كاباسيتور التجريبي اتشال من الإعداد');

// ---- 5) الإصدارات
const appjs = read('web/app.js');
const ver = (appjs.match(/APP_VERSION = '([0-9.]+)'/) || [])[1];
const code = +(appjs.match(/APP_VERSION_CODE = (\d+)/) || [])[1];
const gradle = read('native/android/app/build.gradle');
const gcode = +(gradle.match(/versionCode (\d+)/) || [])[1];
const gname = (gradle.match(/versionName "([0-9.]+)"/) || [])[1];
const pkg = JSON.parse(read('native/package.json'));
const pub = JSON.parse(read('web/version.json'));
ok(/^\d+\.\d+\.\d+$/.test(ver || '') && Number.isInteger(code) && code > 0, 'app.js فيه إصدار ورقم بناء (' + ver + ' / ' + code + ')');
ok(gcode === code && gname === ver, 'build.gradle مطابق لـapp.js (' + gname + ' / ' + gcode + ')');
ok(pkg.version === ver, 'native/package.json مطابق لـapp.js (' + pkg.version + ')');
ok(code > Number(pub.versionCode), 'إصدار التطبيق أحدث من المنشور (شريط التحديث هيفتح)');

console.log('\n' + n + ' فحص، ' + (process.exitCode ? 'فيه فشل' : 'كله نجح'));
