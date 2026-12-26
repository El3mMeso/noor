# نور | Noor

**حقوق النشر © 2026 el3mm_mesoo. مرخّص بموجب GPL-3.0-only.** · Copyright (c) 2026 el3mm_mesoo. **Licensed under GPL-3.0-only** (see `LICENSE` and `NOTICE.md`).

Instagram: [@el3mm_mesoo](https://www.instagram.com/el3mm_mesoo/)

[![الموقع | Website](https://img.shields.io/badge/Website-Open-0b3d36)](https://el3mmeso.github.io/noor/) [![Android APK](https://img.shields.io/badge/Android-APK-0b3d36)](https://github.com/El3mMeso/noor/releases/latest)

- **الموقع | Website:** https://el3mmeso.github.io/noor/ (يعمل على الموبايل ويمكن إضافته للشاشة الرئيسية | works on mobile, can be added to the home screen)
- **صفحة التحميل | Download page:** https://el3mmeso.github.io/noor/download.html
- **متجر F-Droid الخاص | F-Droid repo:** `https://el3mmeso.github.io/fdroid/repo`
- **أندرويد | Android:** https://github.com/El3mMeso/noor/releases/latest (APK موقّع، مع SHA-256 | signed APK with SHA-256)

> **تنبيه | Notice:** لم تتم بعد مراجعة شرعية نهائية للنصوص الدينية. التفاصيل أدناه. | The religious texts have not had a final scholarly review yet. Details below.

<p align="center">
<img src="screenshots/1-home.png" width="22%" alt="مواقيت الصلاة | Prayer times">
<img src="screenshots/2-adhkar.png" width="22%" alt="الأذكار | Adhkar">
<img src="screenshots/7-quran-list.png" width="22%" alt="القرآن | Quran">
<img src="screenshots/8-quran-reader.png" width="22%" alt="قراءة القرآن | Quran reader">
</p>
<p align="center">
<img src="screenshots/3-tasbeeh.png" width="22%" alt="المسبحة | Tasbih">
<img src="screenshots/4-qibla.png" width="22%" alt="القبلة | Qibla">
<img src="screenshots/6-settings.png" width="22%" alt="الإعدادات | Settings">
<img src="screenshots/9-about.png" width="22%" alt="عن التطبيق | About">
</p>

## الإصدارات | Releases

إجراء الإصدار خطوة بخطوة: `RELEASE.md`. التغييرات: `CHANGELOG.md`. ملف الإصدار اللي التطبيق بيقرأه: `web/version.json`. سياسة الخصوصية: `web/privacy.html`.

## صدقة جارية | Sadaqah Jariyah

هذا العمل **صدقة جارية على جميع موتى المسلمين**. اللهم اغفر لهم وارحمهم واجعل هذا العمل في ميزان حسناتهم. لا تنساهم في دعواتك.

This project is an ongoing charity (sadaqah jariyah) for all deceased Muslims. O Allah, forgive them, have mercy on them, and put this work in the scale of their good deeds. Do not forget them in your prayers. The dedication must be kept with any copy (see NOTICE.md).


## تنبيه مهم | Important notice
النصوص الدينية (القرآن، التفسير، الأذكار وعزوها ودرجاتها) **رُوجعت مقابل مصادر مرجعية (مقارنة برمجية)** ولم تخضع بعد **لمراجعة نهائية من عالم شرعي**. المفتوح: عزو آية الكرسي (صباحًا/مساءً للحاكم، وبعد الصلاة للنسائي في الكبرى) لم يُتحقق منه، وألفاظ تسجيلات الأذان لم تُراجع سمعيًا. التفاصيل في `VERIFICATION.md`.

The religious texts were checked programmatically against reference sources but have NOT had a final scholarly review. Open items: Ayat al-Kursi attribution, and the wording of the adhan recordings.

## ما هو؟
تطبيق وموقع عربي (RTL) يضم: مواقيت الصلاة وتنبيهاتها، الأذان بأربعة أصوات، الأذكار (صباح، مساء، بعد الصلاة، نوم، استيقاظ، متنوعة)، القرآن الكريم مع التفسير والتلاوة بثمانية قراء، المسبحة، اتجاه القبلة، التاريخ الهجري.

## النسخ
| النسخة | المجلد | الحالة |
|---|---|---|
| المتصفح / PWA | `web/` | جاهزة وتعمل. شغّلها: `cd web && python3 -m http.server 8000` |
| أندرويد | `native/android` | APK موقّع في صفحة الإصدارات (Capacitor) |
| آيفون | `native/ios` | مشروع Xcode جاهز، لم يُبنَ (يحتاج Mac وحساب Apple Developer) |

## البناء
```
cd native && npm ci
npx cap sync android && cd android && ./gradlew assembleDebug     # JDK 21 + Android SDK 35
npx cap sync ios && npx cap open ios                               # على Mac
```
اختبارات: `node tests/prayer.test.js` و `node tests/e2e.js` (يحتاج Chrome)، واختبارات الدفعتين: `node tests/features.test.js` و `node tests/features-b.test.js`. تقارير التحقق من المصادر في `verification/`.

## المصادر والتحقق
انظر `VERIFICATION.md` و `CREDITS.md`. **المراجعة الشرعية النهائية من جهة علمية مختصة (الأزهر/دار الإفتاء) لم تتم بعد وهي شرط قبل النشر العام.**
