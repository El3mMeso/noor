// نسخة التطبيق من غير كود التحليلات.
// الموقع بيفضل فيه Cloudflare Web Analytics، لكن الأبلكيشن لازم ما يبعتش أي حاجة،
// فالخطوة دي بتشيل وسم التحليلات من النسخة اللي `cap sync` بتحطها في `assets/public`،
// وبتتأكد إن مفيش أثر ليه في أي ملف هناك. لو الأثر فضل، البناء بيفشل.
//
// الاستخدام: node scripts/app-assets.mjs [مجلد الأصول]
// الافتراضي: native/android/app/src/main/assets/public
import fs from 'node:fs';
import path from 'node:path';

const NEEDLE = 'cloudflareinsights';
const CSP_HOSTS = [/ https:\/\/static\.cloudflareinsights\.com/g, / https:\/\/cloudflareinsights\.com/g];
const TEXT = /\.(html|htm|js|mjs|json)$/i;

const root = process.argv[2] || path.join('native', 'android', 'app', 'src', 'main', 'assets', 'public');

if (!fs.existsSync(root)) {
  console.error('app-assets: المجلد مش موجود: ' + root);
  process.exit(1);
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

let cleaned = 0;
for (const file of walk(root)) {
  if (!TEXT.test(file)) continue;
  const src = fs.readFileSync(file, 'utf8');
  if (!src.includes(NEEDLE)) continue;
  let out = src
    .split('\n')
    .map(line => {
      if (!line.includes(NEEDLE)) return line;
      // سطر سياسة المحتوى بيفضل، بس بنشيل منه نطاقات التحليلات
      if (line.includes('Content-Security-Policy')) {
        let l = line;
        for (const re of CSP_HOSTS) l = l.replace(re, '');
        return l;
      }
      return null; // سطر وسم التحليلات بيتشال خالص
    })
    .filter(l => l !== null)
    .join('\n');
  for (const re of CSP_HOSTS) out = out.replace(re, '');
  fs.writeFileSync(file, out);
  cleaned++;
  console.log('app-assets: نظّفت ' + path.relative(root, file));
}

const left = walk(root).filter(f => fs.readFileSync(f).includes(NEEDLE));
if (left.length) {
  console.error('app-assets: لسه فيه أثر للتحليلات في: ' + left.map(f => path.relative(root, f)).join(', '));
  process.exit(1);
}
console.log('app-assets: نسخة التطبيق نضيفة من التحليلات (' + cleaned + ' ملف اتغيّر).');
