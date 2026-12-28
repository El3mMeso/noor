package com.el3mmmesoo.noor;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/**
 * نتيجة جلسة التثبيت اللي بيفتحها النظام. لما النظام يطلب تأكيد المستخدم بنفتح شاشته،
 * ولما التثبيت يخلص بنقول للواجهة عشان تعرف تعرض إيه.
 */
public class NoorInstallReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !NoorUpdatePlugin.ACTION_INSTALL_RESULT.equals(intent.getAction())) return;
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { context.startActivity(confirm); } catch (Exception ignored) { }
            }
            NoorUpdatePlugin.dispatchInstallResult("pending", null);
        } else if (status == PackageInstaller.STATUS_SUCCESS) {
            NoorUpdatePlugin.dispatchInstallResult("success", null);
        } else {
            String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            NoorUpdatePlugin.dispatchInstallResult("failed", msg == null ? "" : msg);
        }
    }
}
