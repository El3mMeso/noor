package com.el3mmmesoo.noor;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * جدول المواقيت اللي الواجهة بتبعته للتطبيق الأصلي، والويدجت بيقرأه من هنا
 * عشان يفضل شغال والتطبيق مقفول. التخزين محلي على الجهاز بس، مفيش أي إرسال.
 */
final class NoorWidgetStore {

    private static final String PREFS = "noor_widget";
    private static final String KEY_SCHEDULE = "schedule";

    private NoorWidgetStore() {
    }

    static void save(Context context, String json) {
        prefs(context).edit().putString(KEY_SCHEDULE, json).apply();
    }

    static String load(Context context) {
        return prefs(context).getString(KEY_SCHEDULE, null);
    }

    static void clear(Context context) {
        prefs(context).edit().remove(KEY_SCHEDULE).apply();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
