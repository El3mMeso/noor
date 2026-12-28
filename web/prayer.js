// حساب المواقيت فلكيًا؛ على خطوط العرض العالية تُطبَّق قاعدة «سُبع الليل» لما الزاوية تتعذر.
(function (root) {
  const R = Math.PI / 180;
  // adjustSec: تصحيح بالثواني بيطابق مواقيت الهيئة المصرية العامة للمساحة (اللي دار الإفتاء المصرية بتعتمدها).
  // حسابنا الشمسي بيطلع متأخر حوالي ١٠-٢٠ ثانية عن حساب الهيئة، والفرق ما بيبانش غير لما الوقت الحقيقي
  // يبقى قريب من نص الدقيقة فيقلب الدقيقة المعروضة. الأرقام دي اتظبطت على ١٦٨ قيمة منشورة
  // (٢٨ يوم × ٦ أوقات، فبراير ٢٠٢٦) وبقت مطابقة تمامًا، وبتطابق كمان صف ٢٦ ديسمبر ٢٠٢٦ المنشور.
  // باقي الطرق من غير تصحيح.
  const METHODS = {
    egypt: { name: 'الهيئة المصرية العامة للمساحة (مصر)', fajr: 19.5, isha: 17.5,
      adjustSec: { fajr: -11, sunrise: -20, dhuhr: -13, asr: -10, maghrib: -12, isha: -10 } },
    mwl: { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
    makkah: { name: 'أم القرى (مكة المكرمة)', fajr: 18.5, ishaMin: 90 },
    karachi: { name: 'جامعة العلوم الإسلامية بكراتشي', fajr: 18, isha: 18 },
    dubai: { name: 'الإمارات (دبي)', fajr: 18.2, isha: 18.2 },
  };
  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunPos(jd) {
    const D = jd - 2451545.0;
    const g = (357.529 + 0.98560028 * D) % 360;
    const q = (280.459 + 0.98564736 * D) % 360;
    const L = (q + 1.915 * Math.sin(g * R) + 0.020 * Math.sin(2 * g * R)) % 360;
    const e = 23.439 - 0.00000036 * D;
    const RA = Math.atan2(Math.cos(e * R) * Math.sin(L * R), Math.cos(L * R)) / R / 15;
    const dec = Math.asin(Math.sin(e * R) * Math.sin(L * R)) / R;
    let eqt = q / 15 - ((RA + 24) % 24);
    if (eqt > 12) eqt -= 24; if (eqt < -12) eqt += 24;
    return { dec, eqt };
  }
  const fix = h => ((h % 24) + 24) % 24;
  const bad = h => typeof h !== 'number' || !isFinite(h) || isNaN(h);
  // يعيد أوقات الصلاة بالساعات العشرية (بتوقيت المنطقة tz)
  function compute(date, lat, lon, tz, opts) {
    opts = opts || {};
    const M = METHODS[opts.method || 'egypt'] || METHODS.egypt;
    const asrF = opts.hanafi ? 2 : 1;
    const jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lon / (15 * 24);
    const noonSun = sunPos(jd + 0.5);
    const transit = 12 + tz - lon / 15 - noonSun.eqt;
    const at = (angle, ccw, hourGuess) => {
      const s = sunPos(jd + hourGuess / 24);
      const c = (-Math.sin(angle * R) - Math.sin(lat * R) * Math.sin(s.dec * R)) / (Math.cos(lat * R) * Math.cos(s.dec * R));
      if (c > 1 || c < -1) return NaN;
      const t = Math.acos(c) / R / 15;
      return transit + (ccw ? -t : t);
    };
    const asrAt = () => {
      const s = sunPos(jd + 0.65);
      const alt = Math.atan(1 / (asrF + Math.tan(Math.abs(lat - s.dec) * R))) / R;
      const c = (Math.sin(alt * R) - Math.sin(lat * R) * Math.sin(s.dec * R)) / (Math.cos(lat * R) * Math.cos(s.dec * R));
      if (c > 1 || c < -1) return NaN;
      return transit + Math.acos(Math.max(-1, Math.min(1, c))) / R / 15;
    };
    const sunrise = at(0.833, true, 6), sunset = at(0.833, false, 18);
    let fajr = at(M.fajr, true, 5);
    // ishaMin جوه الطريقة = عدد الدقايق بعد المغرب. opts.ishaMin بيغيّرها لليلة معينة
    // (أم القرى: ٩٠ دقيقة، و١٢٠ في رمضان) من غير ما تلمس باقي الطرق.
    let isha = M.ishaMin ? sunset + (opts.ishaMin || M.ishaMin) / 60 : at(M.isha, false, 19);

    // قاعدة خطوط العرض العالية: لو الزاوية لم تتحقق (فجر/عشاء NaN) نقسّم الليل.
    // الافتراضي سُبع الليل (تُستعمل عند الحنابلة وبعض الهيئات)، والبديل نصف الليل.
    let highLat = false;
    if (!bad(sunrise) && !bad(sunset)) {
      const night = fix(sunrise - sunset + 24); // طول الليل بالساعات
      const rule = opts.highLat || 'seventh';
      const portion = rule === 'middle' ? night / 2 : rule === 'angle' ? night / 60 * M.fajr : night / 7;
      if (bad(fajr)) { fajr = sunrise - portion; highLat = true; }
      if (bad(isha)) { isha = sunset + portion; highLat = true; }
    }
    const r = {
      fajr, sunrise, dhuhr: transit, asr: asrAt(), maghrib: sunset, isha,
    };
    for (const k in r) {
      if (bad(r[k])) continue;
      const cal = M.adjustSec && M.adjustSec[k] ? M.adjustSec[k] / 3600 : 0;
      const man = opts.adjust && opts.adjust[k] ? opts.adjust[k] / 60 : 0;
      r[k] = fix(r[k] + cal + man);
    }
    r.highLat = highLat;
    return r;
  }
  function qibla(lat, lon) {
    const kl = 21.4225 * R, kn = 39.8262 * R, p = lat * R, dl = kn - lon * R;
    return (Math.atan2(Math.sin(dl), Math.cos(p) * Math.tan(kl) - Math.sin(p) * Math.cos(dl)) / R + 360) % 360;
  }
  function fmt(h, h12) {
    if (bad(h)) return '--:--';
    let m = Math.round(h * 60), hh = Math.floor(m / 60) % 24, mm = m % 60;
    if (h12) { const s = hh >= 12 ? 'م' : 'ص'; hh = hh % 12 || 12; return hh + ':' + String(mm).padStart(2, '0') + ' ' + s; }
    return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }
  const api = { compute, qibla, fmt, METHODS };
  if (typeof module !== 'undefined') module.exports = api; else root.Prayer = api;
})(this);
