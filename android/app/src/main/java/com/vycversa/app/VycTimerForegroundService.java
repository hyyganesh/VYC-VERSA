package com.vycversa.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.media.session.MediaSession;
import android.os.Build;
import android.os.IBinder;
import android.support.v4.media.session.MediaSessionCompat;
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

        if (!VycTimerStorage.isAppInForeground(context)
            && VycTimerStorage.isOverlayEnabled(context)
            && VycOverlayIslandService.canDraw(context)) {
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
        String type = primary.optString("type", "timer");
        String toolId = primary.optString("toolId", "countdown-timer");
        String status = primary.optString("status", "running");
        long startTs = primary.optLong("startTimestamp", System.currentTimeMillis());
        long endTs = primary.optLong("endTimestamp", System.currentTimeMillis());
        long remainingMs = primary.optLong("remainingMs", 0L);
        int activeCount = VycTimerStorage.getActiveTimers(this).size();
        boolean isStopwatch = "stopwatch".equals(type);

        // Publish to vivo / iQOO Origin Island when running on supported OriginOS devices
        VycOriginIslandBridge.syncTimer(this, primary);
        MediaSessionCompat.Token originToken = VycOriginIslandBridge.isSupportedDevice()
            ? VycOriginIslandBridge.getOrCreateToken(this)
            : null;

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
        String subtitle = isStopwatch
            ? (running ? "Stopwatch active · Tap to open" : "Paused · " + VycTimerStorage.formatRemaining(remainingMs) + " elapsed")
            : activeCount > 1
                ? (running ? "Active countdown · +" + (activeCount - 1) + " more" : "Paused · " + VycTimerStorage.formatRemaining(remainingMs) + " left")
                : (running ? "Countdown running · Tap to open" : "Paused · " + VycTimerStorage.formatRemaining(remainingMs) + " remaining");

        Notification notif;
        if (Build.VERSION.SDK_INT >= 36) {
            notif = buildLiveUpdateNotification(
                id,
                title,
                subtitle,
                running,
                isStopwatch,
                startTs,
                endTs,
                remainingMs,
                contentIntent,
                originToken
            );
        } else {
            NotificationCompat.Builder builder = new NotificationCompat.Builder(this, VycNotificationHelper.CHANNEL_LIVE_ISLAND)
                .setSmallIcon(R.drawable.ic_vyc_notification)
                .setColor(Color.BLACK)
                .setContentTitle(title)
                .setContentText(subtitle)
                .setSubText("VycVersa Live")
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(true)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setContentIntent(contentIntent);

            if (isStopwatch) {
                if (running) {
                    builder.setWhen(startTs);
                    builder.setUsesChronometer(true);
                    builder.setChronometerCountDown(false);
                } else {
                    builder.setUsesChronometer(false);
                }
            } else if (running && endTs > System.currentTimeMillis()) {
                builder.setWhen(endTs);
                builder.setUsesChronometer(true);
                builder.setChronometerCountDown(true);
            } else {
                builder.setUsesChronometer(false);
            }

            if (running) {
                PendingIntent pausePi = buildActionIntent(id, VycTimerActionReceiver.ACTION_PAUSE, 11);
                builder.addAction(0, "Pause", pausePi);
            } else {
                PendingIntent resumePi = buildActionIntent(id, VycTimerActionReceiver.ACTION_RESUME, 12);
                builder.addAction(0, "Resume", resumePi);
            }

            PendingIntent stopPi = buildActionIntent(id, VycTimerActionReceiver.ACTION_STOP, 13);
            builder.addAction(0, "Stop", stopPi);

            if (originToken != null) {
                builder.setStyle(
                    new androidx.media.app.NotificationCompat.MediaStyle()
                        .setMediaSession(originToken)
                        .setShowActionsInCompactView(0, 1)
                );
            }
            notif = builder.build();
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(TIMER_NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(TIMER_NOTIFICATION_ID, notif);
        }

        return START_STICKY;
    }

    private Notification buildLiveUpdateNotification(
        String id,
        String title,
        String subtitle,
        boolean running,
        boolean isStopwatch,
        long startTs,
        long endTs,
        long remainingMs,
        PendingIntent contentIntent,
        MediaSessionCompat.Token originToken
    ) {
        Notification.Builder platformBuilder = new Notification.Builder(this, VycNotificationHelper.CHANNEL_LIVE_ISLAND)
            .setSmallIcon(R.drawable.ic_vyc_notification)
            .setColor(Color.BLACK)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setSubText("VycVersa Live")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(true)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setCategory(Notification.CATEGORY_STOPWATCH)
            .setContentIntent(contentIntent);

        if (isStopwatch) {
            if (running) {
                platformBuilder.setWhen(startTs);
                platformBuilder.setUsesChronometer(true);
                platformBuilder.setChronometerCountDown(false);
            } else {
                platformBuilder.setUsesChronometer(false);
            }
        } else if (running && endTs > System.currentTimeMillis()) {
            platformBuilder.setWhen(endTs);
            platformBuilder.setUsesChronometer(true);
            platformBuilder.setChronometerCountDown(true);
        } else {
            platformBuilder.setUsesChronometer(false);
        }

        if (running) {
            PendingIntent pausePi = buildActionIntent(id, VycTimerActionReceiver.ACTION_PAUSE, 11);
            platformBuilder.addAction(new Notification.Action.Builder(null, "Pause", pausePi).build());
        } else {
            PendingIntent resumePi = buildActionIntent(id, VycTimerActionReceiver.ACTION_RESUME, 12);
            platformBuilder.addAction(new Notification.Action.Builder(null, "Resume", resumePi).build());
        }

        PendingIntent stopPi = buildActionIntent(id, VycTimerActionReceiver.ACTION_STOP, 13);
        platformBuilder.addAction(new Notification.Action.Builder(null, "Stop", stopPi).build());

        if (originToken != null && originToken.getToken() instanceof MediaSession.Token) {
            platformBuilder.setStyle(
                new Notification.MediaStyle()
                    .setMediaSession((MediaSession.Token) originToken.getToken())
                    .setShowActionsInCompactView(0, 1)
            );
        }

        try {
            Method promotedMethod = Notification.Builder.class.getMethod("setRequestPromotedOngoing", boolean.class);
            promotedMethod.invoke(platformBuilder, true);
        } catch (Throwable ignored) {
        }
        try {
            Method chipMethod = Notification.Builder.class.getMethod("setShortCriticalText", String.class);
            long liveMs = isStopwatch
                ? (running ? Math.max(0L, System.currentTimeMillis() - startTs) : remainingMs)
                : (running ? Math.max(0L, endTs - System.currentTimeMillis()) : remainingMs);
            String chipText = running ? VycTimerStorage.formatRemaining(liveMs) : "Paused";
            chipMethod.invoke(platformBuilder, chipText);
        } catch (Throwable ignored) {
        }

        return platformBuilder.build();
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
        VycOriginIslandBridge.clearSession();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (VycTimerStorage.pickPrimaryActive(this) == null) {
            VycOriginIslandBridge.clearSession();
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
