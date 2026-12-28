# Credits and third-party terms

| Item | Source | Terms |
|---|---|---|
| Prayer time method | Egyptian General Authority of Survey angles (Fajr 19.5, Isha 17.5), as used by Dar al-Ifta al-Misriyyah | Method/angles only. Own implementation |
| Quran text (Uthmani, Hafs) | https://alquran.cloud (api.alquran.cloud, edition quran-uthmani) | alquran.cloud terms not reviewed; text is the Tanzil Uthmani text. Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project, CC BY 3.0. Terms: verbatim copies only, credit Tanzil and link tanzil.net. Full notice in `web/data/q/TANZIL-NOTICE.txt`. See the open question about the text edits in VERIFICATION.md |
| Tafsir al-Muyassar | King Fahd Complex, via alquran.cloud | Complex terms not reviewed; check before commercial use |
| Tafsir al-Jalalayn | al-Mahalli & al-Suyuti (public domain text), via alquran.cloud | Public domain work; digital edition per alquran.cloud |
| Al-Tafsir al-Waseet | Muhammad Sayyid Tantawi, via alquran.cloud; matched with Quran.com resource 93 | Publisher rights not checked |
| Recitation audio | Streamed live from https://everyayah.com (not bundled) | Reciters' recordings belong to their owners; everyayah provides them for listening. Do not redistribute or bundle without permission |
| Adhan 1 (also bundled in the APK at `native/android/app/src/main/res/raw/adhan1.mp3` for notification sound) | Wikimedia Commons "File:Beautiful adhan.ogg" | CC0 |
| Adhan 2 (also bundled at `res/raw/adhan2.mp3`) | Wikimedia Commons "File:Azan.ogg" (user Andrewler) | CC BY-SA 4.0, attribution required, share-alike applies to the audio |
| Adhan 3 (also bundled at `res/raw/adhan3.mp3`) | Wikimedia Commons "File:The Adhan - Muslim Call to Prayer - Aaqib Azeez.mp3" | CC BY-SA 4.0 |
| Adhan 4 (also bundled at `res/raw/adhan4.mp3`) | Wikimedia Commons "File:Islamic call to worship.oga" | CC BY-SA 4.0 |
| Short notification tone (bundled at `res/raw/noor_tone.mp3`) | Generated for Noor with ffmpeg (three sine notes) | Own work, no third-party rights |

| Font Amiri Quran | https://github.com/google/fonts/tree/main/ofl/amiriquran · Copyright 2010-2022 The Amiri Quran Project Authors (https://github.com/aliftype/amiri) | SIL OFL 1.1. The licence text ships with the font at `web/fonts/OFL.txt` |
| Adhkar wording check | https://github.com/rn0x/Adhkar-json (Hisn al-Muslim data) used only as a comparison reference | n/a |

Adhan files were re-encoded to MP3 128 kbps from the Commons originals (49 to 134 kbps). File pages on commons.wikimedia.org hold the full author and licence details; the reciters are not named there.

## خط المصحف العثماني (اختياري في القارئ)
- **KFGQPC HAFS Uthmanic Script Regular** (UthmanicHafs.ttf, الإصدار 2.2) — مجمع الملك فهد لطباعة المصحف الشريف (King Fahd Glorious Quran Printing Complex)، المدينة المنورة.
- الترخيص: اتفاقية المستخدم المدمجة في ملف الخط نفسه. تسمح بالاستخدام والنسخ والتوزيع مجانًا، وتمنع البيع والتعديل أو الاشتقاق. الملف بيتحزم **زي ما هو من غير أي تعديل** جوه تطبيق مجاني بدون مقابل (GPL-3.0-only، بدون إعلانات)، وده المسموح في الترخيص.
- النص الكامل للترخيص في `web/fonts/KFGQPC-LICENSE.txt` مع بصمة SHA-256 للملف.
- المصدر: http://fonts.qurancomplex.gov.sa/
- الاستخدام: عرض نص القرآن في القارئ لما المستخدم يختار الخط ده. الافتراضي يفضل خط التطبيق الحالي.

This file, `LICENSE` and `NOTICE.md` are also served with the site and copied into the app, so the terms travel with the download. The copies under `web/` are identical to the ones in the repository root; `tests/data.test.js` checks that.
