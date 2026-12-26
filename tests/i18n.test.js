// اختبار قاموس النصوص: كل مفتاح موجود في العربي والإنجليزي، ومفيش نص فاضي، والمتغيرات متطابقة
const path = require('path'), assert = require('assert');
const I = require(path.join(__dirname, '..', 'web', 'i18n.js'));
let n = 0; const ok = (c, m) => { assert(c, m); n++; console.log('✓', m); };

const ar = Object.keys(I.DICT.ar), en = Object.keys(I.DICT.en);
ok(I.langs.length === 2 && I.langs.includes('ar') && I.langs.includes('en'), 'القاموس فيه لغتين: عربي وإنجليزي');
ok(ar.length >= 25, 'عدد النصوص العربية كافٍ للتغطية (' + ar.length + ')');
const missEn = ar.filter(k => !I.DICT.en[k]);
const missAr = en.filter(k => !I.DICT.ar[k]);
ok(missEn.length === 0, 'كل مفتاح عربي له ترجمة إنجليزية (الناقص: ' + (missEn.join(', ') || 'لا شيء') + ')');
ok(missAr.length === 0, 'كل مفتاح إنجليزي موجود في العربي (الناقص: ' + (missAr.join(', ') || 'لا شيء') + ')');
const empty = [...ar, ...en].filter(k => !String(I.DICT.ar[k] || '').trim() || !String(I.DICT.en[k] || '').trim());
ok(empty.length === 0, 'مفيش نص فاضي (المخالف: ' + (empty.join(', ') || 'لا شيء') + ')');
// المتغيرات ({minutes}، {prayer}...) لازم تكون زي بعض في اللغتين
const vars = s => (String(s).match(/\{(\w+)\}/g) || []).sort().join(',');
const bad = ar.filter(k => vars(I.DICT.ar[k]) !== vars(I.DICT.en[k]));
ok(bad.length === 0, 'المتغيرات متطابقة في اللغتين (المخالف: ' + (bad.join(', ') || 'لا شيء') + ')');

ok(I.t('theme.night') === 'ليلي', 'الافتراضي عربي');
ok(I.t('theme.night', null, 'en') === 'Night', 'الإنجليزي يرجع بالإنجليزي');
ok(I.t('preadhan.title', { minutes: 10, prayer: 'الفجر' }).includes('10') && I.t('preadhan.title', { minutes: 10, prayer: 'الفجر' }).includes('الفجر'), 'استبدال المتغيرات يعمل');
ok(I.t('key.not.exists') === 'key.not.exists', 'مفتاح ناقص يرجع نفسه بدل ما يرمي خطأ');

console.log('\n' + n + ' اختبارات نجحت');
