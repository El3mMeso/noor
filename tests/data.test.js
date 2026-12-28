// اختبارات بيانات وملفات: أذكار، إصدار، كاش، روابط، ترميز
const fs = require('fs'), path = require('path'), assert = require('assert');
const W = path.join(__dirname, '..', 'web');
let n = 0; const ok = (c, m) => { assert(c, m); n++; console.log('✓', m); };
const read = f => fs.readFileSync(path.join(W, f), 'utf8');
const A = require(path.join(W, 'adhkar.js'));

// --- الأذكار
const items = Object.values(A).flatMap(c => c.items);
ok(Object.keys(A).length === 6, '6 أقسام أذكار');
ok(items.every(i => i.t && i.n > 0 && i.s), 'كل ذكر عنده نص وعدد ومصدر');
const m4 = A.morning.items[4];
ok(/عَذَابٍ فِي الْقَبْرِ/.test(m4.t), '«أصبحنا وأصبح الملك لله» مكتمل لآخره (عذاب القبر)');
ok(/مسلم \(2723\)/.test(m4.s), 'عزو الصباح بقى مسلم 2723 مش أبو داود 5071');
ok(/عَذَابٍ فِي الْقَبْرِ/.test(A.evening.items[4].t), 'اللفظ المسائي مكتمل كذلك');
ok(A.morning.items[7].w === 1, '«رضيت بالله ربًا» عليه وسم الضعف');
const kursi = items.filter(i => /كُرْسِيُّ/.test(i.t));
ok(kursi.length >= 3 && kursi.every(i => i.w === 1), 'كل أذكار آية الكرسي عليها وسم (غير متحقق)');
ok(/591/.test(A.prayer.items[0].s) && /591/.test(A.prayer.items[1].s), 'أرقام مسلم 591 في أذكار بعد الصلاة');
ok(/597/.test(A.prayer.items[2].s) && /597/.test(A.prayer.items[5].s), 'رقم مسلم 597 للتسبيح وتمام المائة');
ok(/مسلم 2692/.test(A.evening.items[9].s), 'رقم مسلم 2692 لـ«سبحان الله وبحمده» مساءً');

// --- النسخة وملف التحديث
const v = JSON.parse(read('version.json'));
ok(Number.isInteger(v.versionCode) && v.version, 'version.json فيه رقم إصدار');
ok(/^[0-9a-f]{64}$/.test(v.sha256), 'بصمة SHA-256 في version.json سليمة');
ok(v.sizeBytes === 20123463, 'حجم الملف في version.json = 20,123,463 بايت');
ok(/^\d+(\.\d+){2}$/.test(v.version), 'صيغة الإصدار x.y.z');
const appjs = read('app.js');
const code = +(appjs.match(/APP_VERSION_CODE\s*=\s*(\d+)/) || [])[1];
ok(Number.isInteger(code) && code >= v.versionCode, 'إصدار التطبيق مساوي للنسخة المنشورة أو أحدث (شريط التحديث بيتفعّل لما يبقى أحدث)');
ok(/checkUpdate/.test(appjs) && /version\.json/.test(appjs), 'فحص التحديث موجود في التطبيق');

// --- الشروق مش صلاة
ok(/PRAYERS = ORDER\.filter\(k => k !== 'sunrise'\)/.test(appjs), 'الشروق مستثنى من الصلوات القادمة');
ok(/PRAYERS\)/.test(appjs), 'الجدولة بتستخدم قائمة الصلوات بدون الشروق');

// --- اليوم المحلي مش UTC
ok(!/toISOString\(\)\.slice\(0, 10\)/.test(appjs), 'مفتاح يوم الأذكار مش UTC');

// --- كاش
const sw = read('sw.js');
ok(/const VERSION = 'v\d+'/.test(sw), 'اسم الكاش فيه رقم إصدار');
ok(/privacy\.html/.test(sw) && /changelog\.html/.test(sw), 'الصفحات الجديدة داخل الكاش المسبق');
ok(/no-store/.test(sw) && /mode === 'navigate'/.test(sw), 'الشبكة أولًا للتنقل + تحديث في الخلفية');
ok(/credits\.html/.test(sw), 'صفحة الحقوق والمصادر داخل الكاش المسبق');
ok(!/'noor-v6'/.test(sw), 'اسم الكاش القديم اتغير');

// --- الصفحات
const idx = read('index.html');
ok(/<meta name="description"/.test(idx) && /rel="canonical"/.test(idx), 'وصف meta وcanonical موجودين');
ok(/Content-Security-Policy/.test(idx), 'CSP في الميتا');
ok((idx.match(/<svg /g) || []).length >= 7, 'أيقونات SVG حقيقية للتابات والكعبة');
ok(/privacy\.html/.test(idx) && /changelog\.html/.test(idx), 'روابط الخصوصية وما الجديد في الواجهة');
ok(/id="updateBar"/.test(idx), 'شريط التحديث موجود في الصفحة');
const dl = read('download.html');
ok(!/releases\/latest\/download/.test(dl), 'رابط التحميل مش latest/download');
ok(!/أندرويد 23/.test(dl) && /6\.0 \(API 23\)/.test(dl), 'أقل إصدار أندرويد مكتوب صح');
ok(/version\.json/.test(dl), 'صفحة التحميل بتقرأ بيانات الإصدار');
ok(/signingCertSha256/.test(dl) && /sha256/.test(dl), 'البصمات معروضة');
ok(/class="steps"/.test(dl) && /counter\(s\)/.test(dl), 'ترقيم خطوات التثبيت مش معتمد على RTL الافتراضي');

// --- الترخيص موحّد
const files = ['web/index.html', 'web/download.html', 'web/privacy.html', 'web/changelog.html', 'web/credits.html', 'web/app.js', 'README.md', 'NOTICE.md', 'native/package.json'];
const bad = files.filter(f => { const s = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); return /GPL-3\.0(?![-\w])/.test(s); });
ok(bad.length === 0, 'الترخيص موحّد GPL-3.0-only (ملفات مخالفة: ' + (bad.join(', ') || 'لا شيء') + ')');

// --- نسخ ملفات الحقوق داخل web/ (بتتشحن مع الموقع والتطبيق)
const copies = ['LICENSE', 'NOTICE.md', 'CREDITS.md'];
const drift = copies.filter(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8') !== read(f));
ok(drift.length === 0, 'نسخ الحقوق داخل web/ مطابقة للأصل (مخالف: ' + (drift.join(', ') || 'لا شيء') + ')');
ok(/SIL Open Font License/.test(fs.readFileSync(path.join(W, 'fonts', 'OFL.txt'), 'utf8')), 'ترخيص الخط OFL موجود مع الخط');

// --- BOM
const bom = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else { const b = fs.readFileSync(p); if (p.endsWith('.json') && b.includes(Buffer.from([0xEF, 0xBB, 0xBF]))) bom.push(path.relative(W, p)); } } })(path.join(W, 'data'));
ok(bom.length === 0, 'مفيش BOM في ملفات البيانات (المخالف: ' + (bom.join(', ') || 'لا شيء') + ')');

// --- المانيفست والأيقونات
const mf = JSON.parse(read('manifest.json'));
ok(mf.icons.length >= 2 && mf.start_url, 'manifest.json سليم');

console.log(n + ' اختبارات نجحت');
