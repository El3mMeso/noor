// صور المشاركة (مواقيت اليوم، آية، ذكر): كلها بتترسم محليًا بالـcanvas جوه الجهاز،
// ومفيش أي صورة أو نص بيتبعت لأي سيرفر. الصورة بتتسلم لـshare sheet بتاع النظام لو موجود،
// وإلا بتتحفظ في التنزيلات.
(function (root) {
  const T = (k, v) => (root.NoorText ? root.NoorText.t(k, v) : k);
  const W = 1080, H = 1350;
  const GOLD = '#e3c26b', TXT = '#f4f1e6', MUT = '#a9c7bf';
  const HANDLE = '@el3mm_mesoo';
  const RIGHTS = 'حقوق النشر © 2026 el3mm_mesoo · GPL-3.0-only';
  // خط النص: خط عربي بنظام الجهاز (خط المصحف المرفق AmiriQuran مش بيحط الحركات صح في الـcanvas)
  const AR = '"Noto Naskh Arabic", "Amiri", "Geeza Pro", "Segoe UI", serif';
  const UI = '"Noto Naskh Arabic", "Amiri", "Segoe UI", Tahoma, sans-serif';

  function newCanvas() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.direction = 'rtl';
    x.textBaseline = 'alphabetic';
    return { c, x };
  }
  // خلفية واحدة لكل الكروت: تدرج أخضر داكن + إطار ذهبي رفيع + اسم التطبيق
  function frame(x, c) {
    const g = x.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, '#0b3d36'); g.addColorStop(.55, '#093430'); g.addColorStop(1, '#06231f');
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = 'rgba(227,194,107,.5)'; x.lineWidth = 3;
    x.strokeRect(36, 36, c.width - 72, c.height - 72);
    x.textAlign = 'right'; x.direction = 'rtl';
    x.fillStyle = GOLD; x.font = '700 62px ' + UI;
    x.fillText('نور', c.width - 76, 142);
    x.fillStyle = MUT; x.font = '400 26px ' + UI;
    x.fillText('Noor', c.width - 76, 184);
  }
  function wrap(x, text, maxW) {
    const words = String(text).replace(/\s+/g, ' ').trim().split(' '), lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }
  // الفوتر: الهاندل والاسم اللاتيني بيتكتبوا LTR عشان @ والنقط مايتلخبطوش مع اتجاه العربي
  function footer(x, c) {
    x.textAlign = 'center';
    x.direction = 'ltr'; x.fillStyle = GOLD; x.font = '600 30px ' + UI;
    x.fillText(HANDLE, c.width / 2, c.height - 176);
    x.direction = 'rtl'; x.fillStyle = MUT; x.font = '400 22px ' + UI;
    x.fillText('حقوق النشر © 2026', c.width / 2, c.height - 138);
    x.direction = 'ltr'; x.font = '400 21px ' + UI;
    x.fillText('el3mm_mesoo · GPL-3.0-only', c.width / 2, c.height - 104);
  }
  function divider(x, c, y) {
    x.strokeStyle = 'rgba(227,194,107,.8)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(c.width / 2 - 90, y); x.lineTo(c.width / 2 + 90, y); x.stroke();
    x.fillStyle = GOLD; x.beginPath(); x.arc(c.width / 2, y, 6, 0, Math.PI * 2); x.fill();
  }

  // كارت مواقيت اليوم: المدينة، التاريخ الميلادي والهجري، والصلاة الخمسة
  function prayerCard(d) {
    d = d || {};
    const { c, x } = newCanvas();
    frame(x, c);
    x.textAlign = 'center'; x.direction = 'rtl';
    x.fillStyle = GOLD; x.font = '700 56px ' + UI;
    x.fillText(d.title || T('share.card.times'), c.width / 2, 300);
    x.fillStyle = TXT; x.font = '600 42px ' + UI;
    x.fillText(d.city || '', c.width / 2, 374);
    x.fillStyle = MUT; x.font = '400 30px ' + UI;
    if (d.hijri) x.fillText(d.hijri, c.width / 2, 428);
    if (d.greg) x.fillText(d.greg, c.width / 2, 472);
    divider(x, c, 512);
    const rows = d.rows || [], top = 566, rowH = 104;
    rows.forEach((r, i) => {
      const y = top + i * rowH;
      x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(112, y + rowH - 16); x.lineTo(c.width - 112, y + rowH - 16); x.stroke();
      x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = TXT; x.font = '600 44px ' + UI;
      x.fillText(r.name, c.width - 124, y + 52);
      x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = GOLD; x.font = '700 46px ' + UI;
      x.fillText(r.time, 124, y + 52);
    });
    x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = MUT; x.font = '400 23px ' + UI;
    if (d.method) x.fillText(T('share.card.method', { method: d.method }), c.width / 2, H - 236);
    footer(x, c);
    return c;
  }

  // كارت نص (آية أو ذكر): النص في النص، وتحته المرجع أو العدد، وتحته المصدر
  function textCard(d) {
    d = d || {};
    const { c, x } = newCanvas();
    frame(x, c);
    x.textAlign = 'center'; x.direction = 'rtl';
    x.fillStyle = GOLD; x.font = '700 44px ' + UI;
    x.fillText(d.label || '', c.width / 2, 272);
    const maxW = c.width - 232, box = 660;
    const body = String(d.text || '');
    let size = body.length > 900 ? 30 : body.length > 620 ? 34 : body.length > 400 ? 40 : body.length > 220 ? 46 : 54;
    let lines = [], lh = 0;
    for (; ;) {
      x.font = size + 'px ' + AR;
      lines = wrap(x, body, maxW);
      lh = Math.round(size * 1.95);
      if (lines.length * lh <= box || size <= 22) break;
      size -= 2;
    }
    let y = 330 + Math.max(0, (box - lines.length * lh) / 2) + lh;
    x.fillStyle = TXT; x.textAlign = 'center';
    for (const ln of lines) { x.fillText(ln, c.width / 2, y); y += lh; }
    const dy = Math.min(H - 372, y + 26);
    divider(x, c, dy);
    let cursor = dy + 62;
    if (d.ref) { x.fillStyle = GOLD; x.font = '600 32px ' + UI; x.fillText(d.ref, c.width / 2, cursor); cursor += 42; }
    if (d.meta) {
      x.fillStyle = MUT; x.font = '400 23px ' + UI;
      const rows = String(d.meta).split('\n').flatMap(part => wrap(x, part, c.width - 232)).slice(0, 4);
      for (const ln of rows) { x.fillText(ln, c.width / 2, cursor); cursor += 32; }
    }
    footer(x, c);
    return c;
  }

  function ayahCard(d) { return textCard(Object.assign({ label: T('share.card.ayah') }, d)); }
  function dhikrCard(d) {
    const meta = [d.count ? T('share.card.count', { n: d.count }) : '', d.source || ''].filter(Boolean).join(' · ');
    return textCard(Object.assign({}, d, { label: T('share.card.dhikr'), meta }));
  }

  // الخطوط: ننتظر تحميل خط المصحف قبل الرسم، ولو فشل نكمل بخط النظام
  async function ready() {
    try {
      if (document.fonts && document.fonts.load) {
        await document.fonts.load('40px "Noto Naskh Arabic"');
        await document.fonts.load('600 40px "Noto Naskh Arabic"');
      }
    } catch (_) {}
  }
  const toBlob = c => new Promise(r => { try { c.toBlob(r, 'image/png'); } catch (_) { r(null); } });

  // التسليم: share sheet النظام لو بيقبل ملفات، وإلا تنزيل محلي
  async function shareOrDownload(canvas, filename, title) {
    const blob = await toBlob(canvas);
    if (!blob) throw new Error('toBlob failed');
    let file = null;
    try { file = new File([blob], filename, { type: 'image/png' }); } catch (_) {}
    const nav = root.navigator || {};
    if (file && nav.share && nav.canShare && nav.canShare({ files: [file] })) {
      try { await nav.share({ files: [file], title: title || '' }); return 'shared'; }
      catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 5000);
    return 'downloaded';
  }

  const api = { W, H, prayerCard, ayahCard, dhikrCard, textCard, shareOrDownload, toBlob, ready, HANDLE, RIGHTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NoorShare = api;
})(this);
