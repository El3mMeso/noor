package com.el3mmmesoo.noor;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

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
}
