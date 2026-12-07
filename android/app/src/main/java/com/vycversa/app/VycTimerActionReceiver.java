package com.vycversa.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONObject;

public class VycTimerActionReceiver extends BroadcastReceiver {

    public static final String ACTION_PAUSE = "com.vycversa.app.TIMER_PAUSE";
    public static final String ACTION_RESUME = "com.vycversa.app.TIMER_RESUME";
    public static final String ACTION_STOP = "com.vycversa.app.TIMER_STOP";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        String timerId = intent.getStringExtra("timerId");
        if (action == null || timerId == null || timerId.isEmpty()) return;

        JSONObject timer = VycTimerStorage.getTimer(context, timerId);
        if (timer == null) {
            VycTimerForegroundService.sync(context);
            return;
        }

        long now = System.currentTimeMillis();
        try {
            if (ACTION_PAUSE.equals(action)) {
                long endTs = timer.optLong("endTimestamp", now);
                long rem = Math.max(0L, endTs - now);
                timer.put("status", "paused");
                timer.put("remainingMs", rem);
                timer.put("endTimestamp", 0L);
                VycTimerStorage.upsertTimer(context, timer);
                VycNotificationHelper.cancelScheduledNotification(context, "timer:" + timerId);
            } else if (ACTION_RESUME.equals(action)) {
                long rem = Math.max(1000L, timer.optLong("remainingMs", 0L));
                long endTs = now + rem;
                timer.put("status", "running");
                timer.put("endTimestamp", endTs);
                VycTimerStorage.upsertTimer(context, timer);
                String title = timer.optString("title", "Timer");
                VycNotificationHelper.scheduleNotification(
                    context,
                    "timer:" + timerId,
                    "Timer Completed!",
                    title + " has finished. Tap to open Vyc Versa.",
                    endTs,
                    false,
                    title,
                    "timers",
                    timer.optString("toolId", "countdown-timer")
                );
            } else if (ACTION_STOP.equals(action)) {
                timer.put("status", "stopped");
                timer.put("remainingMs", 0L);
                timer.put("endTimestamp", 0L);
                VycTimerStorage.upsertTimer(context, timer);
                VycNotificationHelper.cancelScheduledNotification(context, "timer:" + timerId);
            }
        } catch (Exception ignored) {
        }

        VycTimerForegroundService.sync(context);
        VycNotificationsPlugin.emitTimerStateSync();
    }
}
