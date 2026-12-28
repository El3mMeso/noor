package com.el3mmmesoo.noor;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * تحديث التطبيق من جوه التطبيق: بننزّل ملف الإصدار الجديد في كاش التطبيق، ونتأكد من بصمة
 * SHA-256 اللي في ملف النسخة قبل أي حاجة، وبعدها بنفتح شاشة تثبيت النظام على الملف نفسه.
 * لو أي خطوة فشلت الواجهة بترجع لصفحة التحميل في المتصفح زي ما كانت.
 */
@CapacitorPlugin(name = "NoorUpdate")
public class NoorUpdatePlugin extends Plugin {

    static final String ACTION_INSTALL_RESULT = "com.el3mmmesoo.noor.INSTALL_RESULT";

    private static final long MAX_BYTES = 200L * 1024 * 1024; // سقف أمان لحجم الملف
    private static final int CONNECT_TIMEOUT = 15000;
    private static final int READ_TIMEOUT = 30000;

    /** نتيجة التثبيت بترجع من الريسيفر، والواجهة بتسمع منها. */
    interface InstallListener { void onResult(String state, String message); }
    private static volatile InstallListener installListener;

    static void dispatchInstallResult(String state, String message) {
        InstallListener l = installListener;
        if (l != null) l.onResult(state, message);
    }

    private final AtomicBoolean running = new AtomicBoolean(false);
    private volatile boolean cancelled = false;
    private volatile File verified = null;

    @Override
    protected void handleOnDestroy() {
        installListener = null;
        super.handleOnDestroy();
    }

    /** هل التطبيق مسموح له يفتح شاشة تثبيت؟ (أندرويد 8+) */
    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("allowed", installAllowed());
        call.resolve(ret);
    }

    /** شاشة «تثبيت تطبيقات غير معروفة» للتطبيق نفسه. */
    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT < 26) {
            // قبل أندرويد 8 الإعداد عام على مستوى الجهاز، ومفيش شاشة للتطبيق لوحده
            try {
                Intent i = new Intent(Settings.ACTION_SECURITY_SETTINGS);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
            } catch (Exception e) {
                call.reject("تعذر فتح إعدادات التثبيت", "no_settings");
            }
            return;
        }
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("تعذر فتح إعدادات التثبيت", "no_settings");
        }
    }

    /** تنزيل ملف الإصدار والتحقق من بصمته. بيرجع {state:"ready"} بس لو البصمة طابقت. */
    @PluginMethod
    public void download(final PluginCall call) {
        final String url = call.getString("url", "");
        final String expected = UpdateFiles.normalizeHash(call.getString("sha256", ""));
        final String version = call.getString("version", "");
        if (!UpdateFiles.isHttpsUrl(url)) { call.reject("رابط التنزيل غير مسموح", "bad_url"); return; }
        if (expected == null) { call.reject("بصمة الملف غير معروفة", "bad_hash"); return; }
        if (!running.compareAndSet(false, true)) { call.reject("فيه تنزيل شغال بالفعل", "busy"); return; }
        cancelled = false;

        final Context ctx = getContext().getApplicationContext();
        new Thread(new Runnable() {
            @Override
            public void run() {
                File part = null;
                HttpURLConnection conn = null;
                try {
                    File dir = new File(ctx.getCacheDir(), "update");
                    if (!dir.exists() && !dir.mkdirs()) throw new UpdateException("تعذر تجهيز مساحة للتحديث", "no_storage");
                    String safe = version == null ? "" : version.replaceAll("[^0-9A-Za-z._-]", "");
                    File out = new File(dir, "noor-" + (safe.length() == 0 ? "update" : safe) + ".apk");
                    part = new File(dir, out.getName() + ".part");

                    conn = (HttpURLConnection) new URL(url).openConnection();
                    conn.setConnectTimeout(CONNECT_TIMEOUT);
                    conn.setReadTimeout(READ_TIMEOUT);
                    conn.setInstanceFollowRedirects(true);
                    conn.setRequestProperty("Accept", "application/octet-stream");
                    conn.connect();
                    int code = conn.getResponseCode();
                    if (code != HttpURLConnection.HTTP_OK) throw new UpdateException("السيرفر رجّع " + code, "http_" + code);

                    long total = parseLong(conn.getHeaderField("Content-Length"), -1);
                    if (total > MAX_BYTES) throw new UpdateException("حجم الملف أكبر من المتوقع", "too_big");

                    long read = 0;
                    int lastPercent = -1;
                    long lastEmit = 0;
                    InputStream in = new BufferedInputStream(conn.getInputStream(), 64 * 1024);
                    FileOutputStream fos = new FileOutputStream(part);
                    try {
                        byte[] buf = new byte[64 * 1024];
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            if (cancelled) throw new UpdateException("اتلغى التنزيل", "cancelled");
                            read += n;
                            if (read > MAX_BYTES) throw new UpdateException("حجم الملف أكبر من المتوقع", "too_big");
                            fos.write(buf, 0, n);
                            if (total > 0) {
                                int p = (int) Math.min(100, (read * 100) / total);
                                long now = System.currentTimeMillis();
                                if (p != lastPercent && (now - lastEmit > 120 || p == 100)) {
                                    lastPercent = p;
                                    lastEmit = now;
                                    emitProgress(p);
                                }
                            }
                        }
                        fos.flush();
                        fos.getFD().sync();
                    } finally {
                        try { fos.close(); } catch (Exception ignored) { }
                        try { in.close(); } catch (Exception ignored) { }
                    }
                    if (read == 0) throw new UpdateException("الملف نزل فاضي", "empty");

                    emitState("verifying");
                    String actual = UpdateFiles.sha256(part);
                    if (!UpdateFiles.sameHash(expected, actual)) {
                        if (part.exists()) part.delete();
                        throw new UpdateException("بصمة الملف مش مطابقة", "hash_mismatch");
                    }
                    if (out.exists() && !out.delete()) throw new UpdateException("تعذر تجهيز الملف", "no_storage");
                    if (!part.renameTo(out)) throw new UpdateException("تعذر تجهيز الملف", "no_storage");
                    part = null;
                    verified = out;

                    JSObject ret = new JSObject();
                    ret.put("state", "ready");
                    ret.put("size", out.length());
                    ret.put("path", out.getAbsolutePath());
                    ret.put("sha256", actual);
                    call.resolve(ret);
                } catch (UpdateException e) {
                    if (part != null && part.exists()) part.delete();
                    call.reject(e.getMessage(), e.code);
                } catch (Exception e) {
                    if (part != null && part.exists()) part.delete();
                    call.reject("تعذر تنزيل التحديث", "download_failed");
                } finally {
                    if (conn != null) conn.disconnect();
                    running.set(false);
                }
            }
        }, "noor-update").start();
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        cancelled = true;
        call.resolve();
    }

    /** فتح شاشة تثبيت النظام على الملف اللي اتأكدت بصمته. */
    @PluginMethod
    public void install(PluginCall call) {
        File apk = verified;
        if (apk == null || !apk.exists() || apk.length() == 0) { call.reject("مفيش ملف متحقق منه", "no_file"); return; }
        if (!installAllowed()) { call.reject("التطبيق مش مسموح له يثبت تطبيقات", "no_permission"); return; }
        installListener = new InstallListener() {
            @Override
            public void onResult(String state, String message) {
                JSObject d = new JSObject();
                d.put("state", state);
                if (message != null) d.put("message", message);
                notifyListeners("install", d);
            }
        };
        String err = launchInstaller(apk);
        if (err != null) {
            installListener = null;
            call.reject(err, "install_failed");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("state", "installer");
        call.resolve(ret);
    }

    private boolean installAllowed() {
        if (Build.VERSION.SDK_INT < 26) return true; // الإعداد عام قبل أندرويد 8، والنظام بيسأل وقت التثبيت
        try {
            return getContext().getPackageManager().canRequestPackageInstalls();
        } catch (Exception e) {
            return false;
        }
    }

    /** جلسة PackageInstaller الأول، ولو فشلت ACTION_VIEW على ملف من الـFileProvider. */
    private String launchInstaller(File apk) {
        Context ctx = getContext();
        try {
            PackageInstaller installer = ctx.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(ctx.getPackageName());
            int sessionId = installer.createSession(params);
            PackageInstaller.Session session = installer.openSession(sessionId);
            try {
                try (OutputStream os = session.openWrite("noor.apk", 0, apk.length());
                     InputStream is = new FileInputStream(apk)) {
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = is.read(buf)) > 0) os.write(buf, 0, n);
                    session.fsync(os);
                }
                Intent result = new Intent(ACTION_INSTALL_RESULT).setPackage(ctx.getPackageName());
                int flags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
                PendingIntent pending = PendingIntent.getBroadcast(ctx, sessionId, result, flags);
                session.commit(pending.getIntentSender());
            } finally {
                session.close();
            }
            return null;
        } catch (Throwable first) {
            // بعض الأجهزة بترفض الجلسة؛ بنفتح الملف على شاشة النظام مباشرة
        }
        try {
            Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apk);
            Intent view = new Intent(Intent.ACTION_VIEW);
            view.setDataAndType(uri, "application/vnd.android.package-archive");
            view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(view);
            return null;
        } catch (Throwable second) {
            return "تعذر فتح شاشة التثبيت";
        }
    }

    private void emitProgress(int percent) {
        JSObject d = new JSObject();
        d.put("percent", percent);
        notifyListeners("progress", d);
    }

    private void emitState(String state) {
        JSObject d = new JSObject();
        d.put("state", state);
        notifyListeners("state", d);
    }

    private static long parseLong(String s, long fallback) {
        if (s == null) return fallback;
        try { return Long.parseLong(s.trim()); } catch (Exception e) { return fallback; }
    }

    /** خطأ ليها كود بنرجعه للواجهة عشان تعرف تعمل إيه. */
    private static final class UpdateException extends Exception {
        final String code;
        UpdateException(String message, String code) {
            super(message);
            this.code = code;
        }
    }
}
