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
import android.support.v4.media.session.MediaSessionCompat;
import androidx.core.app.NotificationCompat;

public class VycBackgroundTaskService extends Service {

    public static final String ACTION_START = "com.vycversa.app.ACTION_START_TASK";
    public static final String ACTION_UPDATE = "com.vycversa.app.ACTION_UPDATE_TASK";
    public static final String ACTION_STOP = "com.vycversa.app.ACTION_STOP_TASK";
    private static final int FOREGROUND_ID = 40401;

    public static void startOrUpdate(Context context, String title, String message, int progress) {
        if (context == null) return;
        Intent intent = new Intent(context, VycBackgroundTaskService.class);
        intent.setAction(ACTION_START);
        intent.putExtra("title", title);
        intent.putExtra("message", message);
        intent.putExtra("progress", progress);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent);
            } else {
                context.startService(intent);
            }
        } catch (Exception ignored) {
            // Foreground service may be restricted if called from background without exemption
        }
    }

    public static void stop(Context context) {
        if (context == null) return;
        try {
            context.stopService(new Intent(context, VycBackgroundTaskService.class));
        } catch (Exception ignored) {
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopSelfCleanly();
            return START_NOT_STICKY;
        }

        VycNotificationHelper.ensureChannels(this);

        String title = intent != null ? intent.getStringExtra("title") : null;
        String message = intent != null ? intent.getStringExtra("message") : null;
        int progress = intent != null ? intent.getIntExtra("progress", -1) : -1;

        if (title == null || title.trim().isEmpty()) title = "Vyc Versa";
        if (message == null || message.trim().isEmpty()) message = "Processing task in background...";

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(this, FOREGROUND_ID, openIntent, piFlags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, VycNotificationHelper.CHANNEL_PROGRESS)
            .setSmallIcon(R.drawable.ic_vyc_notification)
            .setColor(Color.BLACK)
            .setContentTitle(title)
            .setContentText(message)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setContentIntent(contentIntent);

        if (progress >= 0 && progress <= 100) {
            builder.setProgress(100, progress, false);
        } else {
            builder.setProgress(100, 0, true);
        }

        VycOriginIslandBridge.syncBackgroundTask(this, title, message, progress);
        MediaSessionCompat.Token originToken = VycOriginIslandBridge.isSupportedDevice()
            ? VycOriginIslandBridge.getOrCreateToken(this)
            : null;
        if (originToken != null && VycTimerStorage.pickPrimaryActive(this) == null) {
            builder.setStyle(
                new androidx.media.app.NotificationCompat.MediaStyle()
                    .setMediaSession(originToken)
            );
        }

        Notification notif = builder.build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(FOREGROUND_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(FOREGROUND_ID, notif);
        }

        return START_NOT_STICKY;
    }

    private void stopSelfCleanly() {
        VycOriginIslandBridge.clearBackgroundTaskIfNoTimer(this);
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
