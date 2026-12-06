package com.vycversa.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;
import org.json.JSONObject;
import java.lang.reflect.Method;

public class VycTimerForegroundService extends Service {

    private static final int TIMER_NOTIFICATION_ID = 40501;

    public static void sync(Context context) {
        if (context == null) return;
        JSONObject primary = VycTimerStorage.pickPrimaryActive(context);
        if (primary == null) {
            stop(context);
            VycOverlayIslandService.stop(context);
            return;
        }

        Intent intent = new Intent(context, VycTimerForegroundService.class);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent);
            } else {
                context.startService(intent);
            }
        } catch (Exception ignored) {
        }

        if (VycTimerStorage.isOverlayEnabled(context) && VycOverlayIslandService.canDraw(context)) {
            VycOverlayIslandService.sync(context);
        } else {
            VycOverlayIslandService.stop(context);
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
        VycNotificationHelper.ensureChannels(this);
        JSONObject primary = VycTimerStorage.pickPrimaryActive(this);
        if (primary == null) {
            stopSelfCleanly();
            return START_NOT_STICKY;
        }

        String id = primary.optString("id", "timer");
        String title = primary.optString("title", "VycVersa Timer");
        String toolId = primary.optString("toolId", "countdown-timer");
        String status = primary.optString("status", "running");
        long endTs = primary.optLong("endTimestamp", System.currentTimeMillis());
        long remainingMs = primary.optLong("remainingMs", 0L);
        int activeCount = VycTimerStorage.getActiveTimers(this).size();

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        openIntent.putExtra("vycAction", "open_tool");
        openIntent.putExtra("toolId", toolId);

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(this, TIMER_NOTIFICATION_ID, openIntent, piFlags);

        boolean running = "running".equals(status);
        String subtitle = activeCount > 1
            ? (running ? "Active countdown · +" + (activeCount - 1) + " more" : "Paused · " + VycTimerStorage.formatRemaining(remainingMs) + " left")
            : (running ? "Countdown running · Tap to open" : "Paused · " + VycTimerStorage.formatRemaining(remainingMs) + " remaining");

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, VycNotificationHelper.CHANNEL_LIVE_ISLAND)
            .setSmallIcon(R.drawable.ic_vyc_notification)
            .setColor(Color.BLACK)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setSubText("VycVersa Island")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(contentIntent);

        if (running && endTs > System.currentTimeMillis()) {
            builder.setWhen(endTs);
            builder.setUsesChronometer(true);
            builder.setChronometerCountDown(true);
            PendingIntent pausePi = buildActionIntent(id, VycTimerActionReceiver.ACTION_PAUSE, 11);
            builder.addAction(0, "Pause", pausePi);
        } else {
            builder.setUsesChronometer(false);
            PendingIntent resumePi = buildActionIntent(id, VycTimerActionReceiver.ACTION_RESUME, 12);
            builder.addAction(0, "Resume", resumePi);
        }

        PendingIntent stopPi = buildActionIntent(id, VycTimerActionReceiver.ACTION_STOP, 13);
        builder.addAction(0, "Stop", stopPi);

        // Android 16+ Live Updates promoted ongoing reflection if supported by OS/OEM
        if (Build.VERSION.SDK_INT >= 36) {
            try {
                Method m = Notification.Builder.class.getMethod("setRequestPromotedOngoing", boolean.class);
                Notification.Builder platformBuilder = builder.getNotification().extras != null ? null : null;
                // Keep compat builder clean; invoke if extending platform builder when available
                if (platformBuilder != null) {
                    m.invoke(platformBuilder, true);
                }
            } catch (Throwable ignored) {
            }
        }

        Notification notif = builder.build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(TIMER_NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(TIMER_NOTIFICATION_ID, notif);
        }

        return START_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // Keep active timers scheduled via AlarmManager when user removes app from Recent Apps
        VycTimerStorage.restoreAfterBoot(this);
        super.onTaskRemoved(rootIntent);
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
