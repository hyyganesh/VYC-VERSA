package com.vycversa.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class VycNotificationReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;

        String id = intent.getStringExtra("id");
        String title = intent.getStringExtra("title");
        String message = intent.getStringExtra("message");
        String source = intent.getStringExtra("source");
        boolean repeatDaily = intent.getBooleanExtra("repeatDaily", false);

        if (id == null || id.isEmpty()) {
            id = "bg-" + System.currentTimeMillis();
        }

        VycNotificationHelper.showNotification(context, id, title, message, source);
        VycNotificationHelper.recordDeliveredBackground(
            context,
            id,
            title != null ? title : "Vyc Versa",
            message != null ? message : "",
            source != null ? source : "Reminder",
            System.currentTimeMillis()
        );

        if (repeatDaily) {
            long nextTrigger = System.currentTimeMillis() + 24L * 60L * 60L * 1000L;
            VycNotificationHelper.scheduleNotification(context, id, title, message, nextTrigger, true, source);
        } else {
            VycNotificationHelper.removeScheduledRecord(context, id);
        }

        VycNotificationsPlugin.notifyIfActive(id, title, message, source);
    }
}
