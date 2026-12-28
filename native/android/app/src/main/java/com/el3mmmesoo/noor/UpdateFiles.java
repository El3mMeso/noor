package com.el3mmmesoo.noor;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * أدوات تنزيل التحديث: فحص الرابط والبصمة وحساب SHA-256.
 * من غير أي اعتماد على أندرويد، عشان تتنضف وتتاختبر على الجهاز نفسه (JVM).
 */
final class UpdateFiles {

    private UpdateFiles() { }

    /** الرابط المسموح: https بس، ومن غير مسافات. */
    static boolean isHttpsUrl(String url) {
        if (url == null) return false;
        String u = url.trim();
        if (u.length() < 10 || u.indexOf(' ') >= 0) return false;
        return u.startsWith("https://");
    }

    /** بصمة صحيحة = 64 حرف hex. بيرجعها صغيرة، أو null لو الشكل غلط. */
    static String normalizeHash(String hash) {
        if (hash == null) return null;
        String s = hash.trim().toLowerCase(Locale.US);
        if (s.length() != 64) return null;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            boolean hex = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
            if (!hex) return null;
        }
        return s;
    }

    /** SHA-256 للملف، نص صغير hex. */
    static String sha256(File file) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
        }
        return hex(md.digest());
    }

    /** مقارنة بصمتين بعد التطبيع، وبمقارنة ثابتة الوقت. */
    static boolean sameHash(String expected, String actual) {
        String a = normalizeHash(expected), b = normalizeHash(actual);
        if (a == null || b == null) return false;
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.US_ASCII), b.getBytes(StandardCharsets.US_ASCII));
    }

    static String hex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) sb.append(String.format(Locale.US, "%02x", b));
        return sb.toString();
    }
}
