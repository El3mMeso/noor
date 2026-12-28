// نسخة الكاش: ارفع الرقم مع كل إصدار (انظر RELEASE.md). الكاش القديم يُحذف عند التفعيل.
const VERSION = 'v8';
const C = 'noor-' + VERSION;
const F = ['./', 'index.html', 'style.css', 'app.js', 'prayer.js', 'adhkar.js', 'quran.js', 'privacy.html', 'changelog.html', 'credits.html',
  'LICENSE', 'NOTICE.md', 'CREDITS.md', 'fonts/OFL.txt', 'data/q/TANZIL-NOTICE.txt',
  'fonts/AmiriQuran.ttf', 'data/surahs.json', 'manifest.json', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k)));
    await self.clients.claim();
    // تحديث الملفات المخزنة مسبقًا في الخلفية، فالتحديث يصل حتى لو لم يتغير هذا الملف نفسه
    const c = await caches.open(C);
    await Promise.all(F.map(async u => {
      try {
        const r = await fetch(new Request(u, { cache: 'no-store' }));
        if (r && r.ok) await c.put(u, r);
      } catch (_) { /* أوفلاين: نكمل بالنسخة المخزنة */ }
    }));
  })());
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  // التنقل بين الصفحات: الشبكة أولًا، والكاش احتياطًا. فالتحديث يظهر مع أول فتحة أونلاين.
  if (e.request.mode === 'navigate' || (e.request.headers.get('accept') || '').includes('text/html')) {
    e.respondWith((async () => {
      try {
        const r = await fetch(new Request(e.request, { cache: 'no-store' }));
        if (r && r.ok) { const c = r.clone(); caches.open(C).then(k => k.put(e.request, c)); }
        return r;
      } catch (_) {
        return (await caches.match(e.request)) || (await caches.match('index.html')) || Response.error();
      }
    })());
    return;
  }
  // باقي الملفات: من الكاش فورًا مع تحديث في الخلفية (stale-while-revalidate)
  e.respondWith((async () => {
    const cached = await caches.match(e.request);
    const net = fetch(e.request).then(r => {
      if (r && r.ok) { const c = r.clone(); caches.open(C).then(k => k.put(e.request, c)); }
      return r;
    }).catch(() => null);
    return cached || (await net) || Response.error();
  })());
});

self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => (cs.length ? cs[0].focus() : self.clients.openWindow('./'))));
});
