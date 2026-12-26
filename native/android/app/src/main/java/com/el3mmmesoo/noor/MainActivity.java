package com.el3mmmesoo.noor;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Bundle;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

// الصلاحيات: الموقع بيُطلب وقت الحاجة فقط (زر «استخدام موقعي الحالي» في الواجهة)،
// والتنبيهات بتُدار من إضافة LocalNotifications.
public class MainActivity extends BridgeActivity {
    private static final int LOCATION_REQUEST = 4001;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // لازم قبل super.onCreate عشان الجسر يلاقي الإضافة وقت التهيئة
        registerPlugin(NoorSystemPlugin.class);
        registerPlugin(NoorWidgetPlugin.class);
        super.onCreate(savedInstanceState);
        ensureLocationPermission();
    }

    private void ensureLocationPermission() {
        boolean fine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean coarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (!fine && !coarse) {
            ActivityCompat.requestPermissions(this, new String[]{
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
            }, LOCATION_REQUEST);
        }
    }
}
