# إجراء الإصدار | Release procedure

الهدف: كل إصدار يكون قابل لإعادة البناء من المستودع، والملف المنشور مطابق للبصمة المعلنة، والتحديث يوصل للمستخدمين القدام.

## 1) قبل البناء — ارفع الأرقام في كل مكان
| المكان | المتغير |
|---|---|
| `native/android/app/build.gradle` | `versionCode` (+1) و`versionName` |
| `web/app.js` | `APP_VERSION` و`APP_VERSION_CODE` |
| `web/sw.js` | `VERSION` (مثال `v7` → `v8`) |
| `native/package.json` | `version` |
| `native/ios/App/App.xcodeproj/project.pbxproj` | `MARKETING_VERSION` و`CURRENT_PROJECT_VERSION` |

`sw.js`: لازم رقم الكاش يتغير مع كل إصدار. حتى لو اتنسي، ملفات الموقع بتتحدث لوحدها (الشبكة أولًا للصفحات + تحديث في الخلفية)، لكن رفع الرقم يضمن مسح أي نسخة قديمة.

## 2) مفتاح التوقيع
`native/android/keystore.properties` (خارج المستودع، متجاهل في `.gitignore`):

```
storeFile=/absolute/path/to/noor-release.jks
storePassword=…
keyAlias=…
keyPassword=…
```

بدون الملف دا البناء بيتوقف كـdebug غير موقّع، ومش بيتسمى إصدار. **المفتاح ما بيتغيرش أبدًا**: لو ضاع، التحديث فوق النسخة القديمة مستحيل.
في CI: أسرار `NOOR_KEYSTORE_BASE64` و`NOOR_KEYSTORE_PASSWORD` و`NOOR_KEY_ALIAS` و`NOOR_KEY_PASSWORD`.

## 3) بناء وتوقيع
```bash
cd native && npm ci && npx cap sync android
cd android && ./gradlew testDebugUnitTest assembleRelease
# الناتج: app/build/outputs/apk/release/app-release.apk
```

## 4) التحقق قبل النشر
```bash
# الصوت مرة واحدة بس: ٥ ملفات في res/raw، ومفيش نسخة في أصول الويب
unzip -l app-release.apk | grep -c 'assets/public/audio'   # لازم يطلع 0
unzip -l app-release.apk | grep -c 'res/raw/adhan'         # لازم يطلع 4
sha256sum app-release.apk                 # يطابق web/version.json → sha256
unzip -l app-release.apk | grep -i meta-inf   # فيه NOOR.RSA
unzip -p app-release.apk META-INF/NOOR.RSA > /tmp/s.rsa
openssl pkcs7 -inform DER -in /tmp/s.rsa -print_certs | openssl x509 -noout -fingerprint -sha256
# لازم يطابق web/version.json → signingCertSha256
```

## 5) النشر على GitHub Releases
- وسم جديد `vX.Y.Z` وملف باسم `Noor-vX.Y.Z.apk`. **ما ترفعش ملف فوق وسم موجود** (اللي حصل في v1.0.0: الملف بقى 1.0.1 تحت نفس الوسم).
- عنوان الإصدار: `Noor vX.Y.Z — Android 6.0+` (مش «debug APK»)، والوصف فيه: التغييرات، الحجم، SHA-256، بصمة الشهادة.
- بعد الرفع: حدّث `web/version.json` (version, versionCode, publishedAt, assetUrl على الوسم الجديد, sizeBytes, sha256) في نفس الالتزام أو اللي بعده، وارفع `CHANGELOG.md` و`web/changelog.html`.
- صفحة التحميل بتقرأ `version.json`، فأي إصدار جديد بيظهر فيها أوتوماتيك.

## 6) F-Droid
حدّث `metadata/com.el3mmmesoo.noor.yml` في مستودع `el3mmeso.github.io/fdroid` بالوسم الجديد، وشغّل fdroidserver، وتأكد إن نفس مفتاح المستودع مستخدم.

## 7) الاختبار على جهاز حقيقي (قبل ما تعلن)
- تثبيت النسخة الجديدة فوق القديمة من غير مسح بيانات.
- تنبيه صلاة فعلي والتطبيق مقفول (صوت الأذان لو مفعّل).
- زر «استخدام موقعي» وطلب صلاحية الموقع.
- فتح سورة جديدة أول مرة أونلاين، وبعدها أوفلاين.
- ظهور شريط «فيه نسخة جديدة» على نسخة أقدم.

## 8) بعد النشر
تأكد إن الموقع اتحدث (GitHub Pages + Cloudflare) وإن `version.json` الجديد ظاهر على الرابط اللي بيشاركه، وإن العداد لسه شغال.
