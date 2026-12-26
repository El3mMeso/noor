package com.el3mmmesoo.noor;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

/**
 * إعدادات نظام ملهاش واجهة من الـWebView.
 * من غير استثناء البطارية، بعض الأجهزة بتوقف منبهات التطبيق وهو مقفول، فالتنبيه مبيوصلش.
 */
@CapacitorPlugin(name = "NoorSystem")
public class NoorSystemPlugin extends Plugin {

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        Intent[] attempts = new Intent[] {
            new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS),
            new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()))
        };
        for (Intent intent : attempts) {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getContext().startActivity(intent);
                call.resolve();
                return;
            } catch (Exception ignored) {
                // الجهاز مش عنده الشاشة دي، بنجرب اللي بعدها
            }
        }
        call.reject("تعذر فتح إعدادات البطارية على الجهاز ده");
    }

    /**
     * مسار ملف صوت الأذان للـWebView.
     * الملفات بتتحزم مرة واحدة بس في res/raw (قناة التنبيه لازم تقرا من raw)، والأصول بتاعت الويب
     * بتتشال من الأبلكيشن عشان ما يبقاش نفس الـ10 ميجا متكررين. فبنسخ الملف مرة واحدة للكاش
     * وبنرجع مساره، والـWebView بيقراه عن طريق Capacitor.convertFileSrc.
     */
    @PluginMethod
    public void adhanUri(PluginCall call) {
        String name = call.getString("name", "adhan3");
        if (name == null || !name.matches("(adhan[1-4]|noor_tone)")) {
            call.reject("اسم صوت غير معروف");
            return;
        }
        try {
            int resId = getContext().getResources().getIdentifier(name, "raw", getContext().getPackageName());
            if (resId == 0) {
                call.reject("الصوت مش موجود في التطبيق");
                return;
            }
            File dir = new File(getContext().getCacheDir(), "adhan");
            if (!dir.exists() && !dir.mkdirs()) {
                call.reject("تعذر تجهيز مجلد الصوت");
                return;
            }
            File out = new File(dir, name + ".mp3");
            if (!out.exists() || out.length() == 0) {
                InputStream in = getContext().getResources().openRawResource(resId);
                FileOutputStream fos = new FileOutputStream(out);
                try {
                    byte[] buf = new byte[16 * 1024];
                    int read;
                    while ((read = in.read(buf)) > 0) {
                        fos.write(buf, 0, read);
                    }
                } finally {
                    try { fos.close(); } catch (Exception ignored) { }
                    try { in.close(); } catch (Exception ignored) { }
                }
            }
            JSObject ret = new JSObject();
            ret.put("uri", Uri.fromFile(out).toString());
            ret.put("name", name);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("تعذر تجهيز صوت الأذان: " + e.getMessage());
        }
    }

    /**
     * فتح رابط بره التطبيق في المتصفح. صفحة التحميل لازم تتفتح في المتصفح نفسه،
     * مش جوه صفحة التطبيق، عشان المتصفح هو اللي ينزّل الملف.
     */
    @PluginMethod
    public void openExternal(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !url.startsWith("https://")) {
            call.reject("رابط غير معروف");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("تعذر فتح المتصفح");
        }
    }
}
