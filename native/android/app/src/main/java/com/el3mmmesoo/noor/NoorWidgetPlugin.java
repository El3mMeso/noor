package com.el3mmmesoo.noor;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * جسر صغير بين الواجهة والويدجت: الواجهة بتبعت جدول المواقيت الجاهز (٧ أيام،
 * بالاسم والوقت وطابع زمني لكل صلاة)، والويدجت بيقرأه من التخزين المحلي
 * ويحدّث نفسه والتطبيق مقفول. مفيش أي بيانات بتطلع من الجهاز.
 */
@CapacitorPlugin(name = "NoorWidget")
public class NoorWidgetPlugin extends Plugin {

    @PluginMethod
    public void setSchedule(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.length() == 0) {
            call.reject("missing json");
            return;
        }
        NoorWidgetStore.save(getContext(), json);
        NoorWidgetProvider.refreshAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void clear(PluginCall call) {
        NoorWidgetStore.clear(getContext());
        NoorWidgetProvider.refreshAll(getContext());
        call.resolve();
    }
}
