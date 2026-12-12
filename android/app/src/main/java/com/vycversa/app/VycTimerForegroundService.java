package com.vycversa.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONObject;

public class VycTimerForegroundService extends Service {

    public static final String ACTION_SYNC = "com.vycversa.app.ACTION_SYNC_TIMER";
    public static final String ACTION_STOP = "com.vycversa.app.ACTION_STOP_TIMER_SVC";
    private static final int TIMER_NOTIFICATION_ID = 40402;
    private static final long TICK_INTERVAL_MS = 1000L;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean tickerActive = false;

    private final Runnable tickRunnable = new Runnable() {
        @Override
        public void run() {
            JSONObject primary = VycTimerStorage.pickPrimaryActive(VycTimerForegroundService.this);
            if (primary == null) {
                tickerActive = false;
                stopSelfCleanly();
                return;
            }

            long now = System.currentTimeMillis();
            String status = primary.optString("status", "");
            if ("running".equals(status)) {
                long endTs = primary.optLong("endTimestamp", 0L);
                if (endTs > 0 && endTs <= now) {
                    completeTimerFromService(primary, endTs);
                    return;
                }
            }

            NotificationManagerCompat.from(VycTimerForegroundService.this).notify(
                TIMER_NOTIFICATION_ID,
                buildStandardTimerNotification(primary)
            );
            VycWidgetHelper.refreshAllWidgets(VycTimerForegroundService.this);

            if ("running".equals(status) && tickerActive) {
                handler.postDelayed(this, TICK_INTERVAL_MS);
            } else {
                tickerActive = false;
            }
        }
    };

    public static void sync(Context context) {
        if (context == null) return;
        JSONObject primary = VycTimerStorage.pickPrimaryActive(context);
        if (primary == null) {
            stop(context);
            return;
        }
        Intent intent = new Intent(context, VycTimerForegroundService.class);
        intent.setAction(ACTION_SYNC);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent);
            } else {
                context.startService(intent);
            }
        } catch (Exception ignored) {
        }
    }

    public static void stop(Context context) {
        if (context == null) return;
        try {
            context.stopService(new Intent(context, VycTimerForegroundService.class));
        } catch (Exception ignored) {
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopTicker();
            stopSelfCleanly();
            return START_NOT_STICKY;
        }

        VycNotificationHelper.ensureChannels(this);
        JSONObject primary = VycTimerStorage.pickPrimaryActive(this);
        if (primary == null) {
            stopTicker();
            stopSelfCleanly();
            return START_NOT_STICKY;
        }

        Notification notif = buildStandardTimerNotification(primary);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(TIMER_NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(TIMER_NOTIFICATION_ID, notif);
        }
        VycWidgetHelper.refreshAllWidgets(this);

        if ("running".equals(primary.optString("status"))) {
            startTicker();
        } else {
            stopTicker();
        }

        return START_STICKY;
    }

    private void startTicker() {
        handler.removeCallbacks(tickRunnable);
        tickerActive = true;
        handler.postDelayed(tickRunnable, TICK_INTERVAL_MS);
    }

    private void stopTicker() {
        tickerActive = false;
        handler.removeCallbacks(tickRunnable);
    }

    private void completeTimerFromService(JSONObject timer, long completedAt) {
        String id = timer.optString("id", "timer");
        String title = timer.optString("title", "Timer");
        String toolId = timer.optString("toolId", "countdown-timer");
        String notifTitle = "Timer Completed!";
        String notifMsg = title + " has finished. Tap to open Vyc Versa.";

        VycTimerStorage.markCompleted(this, id, completedAt);
        VycNotificationHelper.cancelScheduledNotification(this, "timer:" + id);

        VycNotificationHelper.showRichNotification(
            this,
            "timer-done:" + id,
            notifTitle,
            notifMsg,
            title,
            "timers",
            toolId,
            null,
            null,
            null,
            "timer-done:" + id
        );
        VycNotificationHelper.recordDeliveredBackground(
            this,
            "timer-done:" + id,
            notifTitle,
            notifMsg,
            title,
            "timers",
            toolId,
            completedAt
        );
        VycNotificationsPlugin.notifyIfActive("timer-done:" + id, notifTitle, notifMsg, title, "timers", toolId);
        VycNotificationsPlugin.emitTimerStateSync();

        JSONObject nextActive = VycTimerStorage.pickPrimaryActive(this);
        if (nextActive != null) {
            NotificationManagerCompat.from(this).notify(
                TIMER_NOTIFICATION_ID,
                buildStandardTimerNotification(nextActive)
            );
            if ("running".equals(nextActive.optString("status"))) {
                startTicker();
            } else {
                stopTicker();
            }
        } else {
            stopTicker();
            stopSelfCleanly();
        }
    }

    private Notification buildStandardTimerNotification(JSONObject timer) {
        String id = timer.optString("id", "timer");
        String title = timer.optString("title", "Timer");
        String toolId = timer.optString("toolId", "countdown-timer");
        boolean running = "running".equals(timer.optString("status"));
        long endTs = timer.optLong("endTimestamp", 0L);
        long now = System.currentTimeMillis();
        long remainingMs = running
            ? Math.max(0L, endTs - now)
            : Math.max(0L, timer.optLong("remainingMs", 0L));

        String remainingText = VycTimerStorage.formatRemaining(remainingMs);
        String subtitle = running ? (remainingText + " remaining") : ("Paused · " + remainingText);

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        openIntent.putExtra("vycAction", "open_tool");
        openIntent.putExtra("toolId", toolId);

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(this, TIMER_NOTIFICATION_ID, openIntent, piFlags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(
            this,
            VycNotificationHelper.CHANNEL_TIMER_RUNNING
        )
            .setSmallIcon(R.drawable.ic_vyc_notification)
            .setColor(Color.BLACK)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setSubText("Vyc Versa")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(contentIntent);

        if (running && endTs > now) {
            builder.setWhen(endTs);
            builder.setUsesChronometer(true);
            builder.setChronometerCountDown(true);
            builder.addAction(0, "Pause", buildActionIntent(id, VycTimerActionReceiver.ACTION_PAUSE, 11));
        } else {
            builder.setUsesChronometer(false);
            builder.addAction(0, "Resume", buildActionIntent(id, VycTimerActionReceiver.ACTION_RESUME, 12));
        }
        builder.addAction(0, "Stop", buildActionIntent(id, VycTimerActionReceiver.ACTION_STOP, 13));

        return builder.build();
    }

    private PendingIntent buildActionIntent(String timerId, String action, int reqOffset) {
        Intent i = new Intent(this, VycTimerActionReceiver.class);
        i.setAction(action);
        i.putExtra("timerId", timerId);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(this, TIMER_NOTIFICATION_ID + reqOffset, i, flags);
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        VycTimerStorage.restoreAfterBoot(this);
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        stopTicker();
        super.onDestroy();
    }

    private void stopSelfCleanly() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
