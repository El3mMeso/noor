package com.el3mmmesoo.noor;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * ويدجت الشاشة الرئيسية: الصلاة القادمة والوقت الباقي عليها.
 *
 * إزاي بيحدّث نفسه من غير ما التطبيق يتفتح:
 * ١) التطبيق لما بيحسب المواقيت بيبعت الجدول (٧ أيام) والويدجت بيترسم فورًا.
 * ٢) منبّه واحد غير دقيق عند دخول كل صلاة بيرسم الصلاة اللي بعدها.
 * ٣) تحديث دوري من النظام كل ٣٠ دقيقة كشبكة أمان (updatePeriodMillis في widget_info).
 * العدّاد نفسه Chronometer جوه الليشر، فالوقت الباقي بيتحرك كل ثانية من غير أي إيقاظ للتطبيق،
 * والمنبهات غير دقيقة فالنظام بيجمعها مع تنبيهات تانية — مفيش استهلاك بطارية زي المنبهات الدقيقة.
 */
public class NoorWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_REFRESH = "com.el3mmmesoo.noor.WIDGET_REFRESH";
    private static final int ALARM_REQUEST = 7301;
    private static final long ALARM_GRACE_MS = 2000L;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) {
            render(context, manager, id);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent == null ? null : intent.getAction();
        if (ACTION_REFRESH.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                || Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            refreshAll(context);
        }
    }

    /** بيرسم كل نسخ الويدجت الموجودة على الشاشة الرئيسية. */
    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, NoorWidgetProvider.class));
        for (int id : ids) {
            render(context, manager, id);
        }
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.noor_widget);
        long now = System.currentTimeMillis();
        JSONObject next = nextPrayer(NoorWidgetStore.load(context), now);
        if (next == null) {
            // الجدول خلص أو لسه ما اتكتبش: نقول للمستخدم يفتح التطبيق بدل ما نعرض وقت غلط
            views.setTextViewText(R.id.w_label, context.getString(R.string.widget_next));
            views.setTextViewText(R.id.w_prayer, context.getString(R.string.widget_open));
            views.setTextViewText(R.id.w_time, "");
            views.setViewVisibility(R.id.w_left, View.GONE);
            views.setViewVisibility(R.id.w_left_txt, View.GONE);
        } else {
            long at = next.optLong("at", now);
            views.setTextViewText(R.id.w_label, context.getString(R.string.widget_next));
            views.setTextViewText(R.id.w_prayer, next.optString("name", ""));
            views.setTextViewText(R.id.w_time, next.optString("label", ""));
            long remain = Math.max(0L, at - now);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                views.setViewVisibility(R.id.w_left, View.VISIBLE);
                views.setViewVisibility(R.id.w_left_txt, View.GONE);
                views.setChronometerCountDown(R.id.w_left, true);
                views.setChronometer(R.id.w_left, SystemClock.elapsedRealtime() + remain, null, true);
            } else {
                // أندرويد ٦ (API 23) مفيهوش عدّاد تنازلي في RemoteViews، بنكتب الوقت الباقي كنص
                views.setViewVisibility(R.id.w_left, View.GONE);
                views.setViewVisibility(R.id.w_left_txt, View.VISIBLE);
                views.setTextViewText(R.id.w_left_txt, remainText(context, remain));
            }
            scheduleNext(context, at);
        }
        views.setOnClickPendingIntent(R.id.w_root, openApp(context));
        manager.updateAppWidget(id, views);
    }

    /** أول صلاة لسه ما دخلش وقتها من الجدول المرتب اللي جاي من الواجهة. */
    private static JSONObject nextPrayer(String json, long now) {
        if (json == null || json.length() == 0) return null;
        try {
            JSONArray items = new JSONObject(json).optJSONArray("items");
            for (int i = 0; items != null && i < items.length(); i++) {
                JSONObject it = items.optJSONObject(i);
                if (it == null) continue;
                if (it.optLong("at", 0L) > now) return it;
            }
        } catch (Exception ignored) {
            // جدول تالف أو قديم: بنعرض رسالة «افتح التطبيق» بدل ما نكسر الويدجت
        }
        return null;
    }

    private static String remainText(Context context, long remain) {
        long minutes = remain / 60000L;
        long hours = minutes / 60L;
        long mins = minutes % 60L;
        StringBuilder out = new StringBuilder(context.getString(R.string.widget_left_prefix)).append(' ');
        if (hours > 0) out.append(hours).append(' ').append(context.getString(R.string.widget_hour)).append(' ');
        out.append(mins).append(' ').append(context.getString(R.string.widget_min));
        return out.toString();
    }

    private static void scheduleNext(Context context, long at) {
        AlarmManager alarm = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarm == null) return;
        Intent intent = new Intent(context, NoorWidgetProvider.class).setAction(ACTION_REFRESH);
        PendingIntent pending = PendingIntent.getBroadcast(context, ALARM_REQUEST, intent, pendingFlags());
        alarm.cancel(pending);
        long when = at + ALARM_GRACE_MS;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            // منبّه غير دقيق: النظام بيجمعه مع تنبيهات تانية، ومحتاجش إذن المنبهات الدقيقة
            alarm.setAndAllowWhileIdle(AlarmManager.RTC, when, pending);
        } else {
            alarm.set(AlarmManager.RTC, when, pending);
        }
    }

    private static PendingIntent openApp(Context context) {
        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(context, 0, open, flags);
    }

    private static int pendingFlags() {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return flags;
    }
}
