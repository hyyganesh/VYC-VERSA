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
        String type = timer.optString("type", "timer");
        boolean isStopwatch = "stopwatch".equals(type);
        try {
            if (ACTION_PAUSE.equals(action)) {
                if (isStopwatch) {
                    long startTs = timer.optLong("startTimestamp", now);
                    long elapsed = Math.max(0L, now - startTs);
                    timer.put("status", "paused");
                    timer.put("remainingMs", elapsed);
                } else {
                    long endTs = timer.optLong("endTimestamp", now);
                    long rem = Math.max(0L, endTs - now);
                    timer.put("status", "paused");
                    timer.put("remainingMs", rem);
                    timer.put("endTimestamp", 0L);
                    VycNotificationHelper.cancelScheduledNotification(context, "timer:" + timerId);
                }
                VycTimerStorage.upsertTimer(context, timer);
            } else if (ACTION_RESUME.equals(action)) {
                if (isStopwatch) {
                    long pausedElapsed = Math.max(0L, timer.optLong("remainingMs", 0L));
                    timer.put("status", "running");
                    timer.put("startTimestamp", now - pausedElapsed);
                    timer.put("endTimestamp", 0L);
                } else {
                    long rem = Math.max(1000L, timer.optLong("remainingMs", 0L));
                    long endTs = now + rem;
                    timer.put("status", "running");
                    timer.put("endTimestamp", endTs);
                    VycNotificationHelper.scheduleNotification(
                        context,
                        "timer:" + timerId,
                        "Timer Completed!",
                        "Your timer has finished. Tap to open Vyc Versa.",
                        endTs,
                        false,
                        timer.optString("title", "Timer"),
                        "timers",
                        timer.optString("toolId", "countdown-timer")
                    );
                }
                VycTimerStorage.upsertTimer(context, timer);
            } else if (ACTION_STOP.equals(action)) {
                timer.put("status", "stopped");
                timer.put("endTimestamp", 0L);
                VycTimerStorage.upsertTimer(context, timer);
                if (!isStopwatch) {
                    VycNotificationHelper.cancelScheduledNotification(context, "timer:" + timerId);
                }
            }
        } catch (Exception ignored) {
        }

        VycTimerForegroundService.sync(context);
        VycNotificationsPlugin.emitTimerStateSync();
    }
}
