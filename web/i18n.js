// قاموس نصوص التطبيق: كل نص جديد له مفتاح واحد في القاموسين العربي والإنجليزي.
// الواجهة عربية أولًا (DEFAULT = 'ar')، والإنجليزي جاهز لأي ترجمة بعدين بدون ما نلمس الكود.
(function (root) {
  const DICT = {
    ar: {
      'settings.theme': 'المظهر',
      'theme.system': 'حسب إعدادات النظام',
      'theme.day': 'نهاري',
      'theme.night': 'ليلي',
      'settings.pre10': 'تنبيه قبل الأذان بـ١٠ دقايق',
      'settings.pre20': 'تنبيه قبل الأذان بـ٢٠ دقيقة',
      'settings.iqama': 'عدّاد الإقامة بعد الأذان',
      'settings.iqamaMins': 'دقايق الإقامة لكل صلاة',
      'preadhan.title': 'فاضل {minutes} دقيقة على أذان {prayer}',
      'preadhan.body': 'استعد للصلاة · {city}',
      'iqama.now': 'الإقامة بعد',
      'iqama.title': 'الإقامة بعد {minutes} دقيقة',
      'iqama.body': 'صلاة {prayer} · {city}',
      'iqama.minutes': 'دقايق',
      'iqama.duration': 'مدة الإقامة',
      'resume.saved': 'كنت وقفت عند سورة {surah} — الآية {ayah}',
      'resume.continue': 'متابعة القراءة',
      'resume.jump': 'روح للآية',
      'resume.hide': 'إخفاء',
      'resume.list': 'متابعة من آخر موضع',
      'share.times': 'مشاركة مواقيت اليوم',
      'share.ayah': 'مشاركة',
      'share.dhikr': 'مشاركة',
      'share.card.times': 'مواقيت الصلاة',
      'share.card.ayah': 'من القرآن الكريم',
      'share.card.dhikr': 'ذكر',
      'share.card.count': 'التكرار: {n}',
      'share.card.method': 'طريقة الحساب: {method}',
      'share.fail': 'مش قادر أعمل الصورة. جرّب تاني.',
      'share.done': 'الصورة جاهزة للمشاركة.',
      'share.cancelled': 'المشاركة اتلغت.',
    },
    en: {
      'settings.theme': 'Theme',
      'theme.system': 'Follow system',
      'theme.day': 'Day',
      'theme.night': 'Night',
      'settings.pre10': 'Alert 10 minutes before the adhan',
      'settings.pre20': 'Alert 20 minutes before the adhan',
      'settings.iqama': 'Iqama countdown after the adhan',
      'settings.iqamaMins': 'Iqama minutes for each prayer',
      'preadhan.title': '{minutes} minutes until {prayer}',
      'preadhan.body': 'Get ready for prayer · {city}',
      'iqama.now': 'Iqama in',
      'iqama.title': 'Iqama in {minutes} minutes',
      'iqama.body': '{prayer} · {city}',
      'iqama.minutes': 'min',
      'iqama.duration': 'Iqama duration',
      'resume.saved': 'You stopped at {surah}, ayah {ayah}',
      'resume.continue': 'Continue reading',
      'resume.jump': 'Go to the ayah',
      'resume.hide': 'Hide',
      'resume.list': 'Resume from the last position',
      'share.times': "Share today's prayer times",
      'share.ayah': 'Share',
      'share.dhikr': 'Share',
      'share.card.times': 'Prayer times',
      'share.card.ayah': 'From the Quran',
      'share.card.dhikr': 'Dhikr',
      'share.card.count': 'Repeat: {n}',
      'share.card.method': 'Calculation method: {method}',
      'share.fail': "Couldn't create the image. Try again.",
      'share.done': 'The image is ready to share.',
      'share.cancelled': 'Sharing was cancelled.',
    },
  };
  const DEFAULT = 'ar';
  function t(key, vars, lang) {
    const l = lang || DEFAULT;
    const s = (DICT[l] && DICT[l][key]) || DICT[DEFAULT][key] || key;
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m)) : s;
  }
  const api = { t, DICT, langs: Object.keys(DICT), defaultLang: DEFAULT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NoorText = api;
})(this);
