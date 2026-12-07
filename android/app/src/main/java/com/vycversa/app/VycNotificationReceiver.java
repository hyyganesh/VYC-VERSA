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
        String channelType = intent.getStringExtra("channelType");
        String toolId = intent.getStringExtra("toolId");
        boolean repeatDaily = intent.getBooleanExtra("repeatDaily", false);

        if (id == null || id.isEmpty()) {
            id = "bg-" + System.currentTimeMillis();
        }
        if (channelType == null || channelType.isEmpty()) {
            channelType = "general";
        }

        boolean isTimerAlarm = id.startsWith("timer:");
        String timerId = isTimerAlarm ? id.substring("timer:".length()) : null;
        if (isTimerAlarm && timerId != null && !timerId.isEmpty()) {
            VycTimerStorage.markCompleted(context, timerId, System.currentTimeMillis());
            VycTimerForegroundService.sync(context);
        }

        String dedupKey = repeatDaily
            ? null
            : (isTimerAlarm && timerId != null && !timerId.isEmpty() ? "timer-done:" + timerId : "alarm:" + id);
        VycNotificationHelper.showRichNotification(
            context,
            isTimerAlarm && timerId != null ? "timer-done:" + timerId : id,
            title,
            message,
            source,
            channelType,
            toolId,
            null,
            null,
            null,
            dedupKey
        );

        VycNotificationHelper.recordDeliveredBackground(
            context,
            id,
            title != null ? title : "Vyc Versa",
            message != null ? message : "",
            source != null ? source : "Vyc Versa",
            channelType,
            toolId != null ? toolId : "",
            System.currentTimeMillis()
        );

        if (repeatDaily) {
            long nextTrigger = System.currentTimeMillis() + 24L * 60L * 60L * 1000L;
            VycNotificationHelper.scheduleNotification(
                context,
                id,
                title,
                message,
                nextTrigger,
                true,
                source,
                channelType,
                toolId
            );
        } else {
            VycNotificationHelper.removeScheduledRecord(context, id);
        }

        VycNotificationsPlugin.notifyIfActive(id, title, message, source, channelType, toolId);
    }
}
