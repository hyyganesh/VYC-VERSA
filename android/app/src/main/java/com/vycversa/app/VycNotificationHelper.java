package com.vycversa.app;

import android.app.AlarmManager;
import android.app.DownloadManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

public final class VycNotificationHelper {

    public static final String CHANNEL_ID = "vyc_versa_alerts";
    public static final String CHANNEL_TIMERS = "vyc_timers";
    public static final String CHANNEL_CONVERSIONS = "vyc_conversions";
    public static final String CHANNEL_DOWNLOADS = "vyc_downloads";
    public static final String CHANNEL_PROGRESS = "vyc_progress";
    public static final String CHANNEL_TIMER_RUNNING = "vyc_timer_running_live";

    private static final String PREFS_SCHEDULED = "vyc_versa_scheduled_notifs";
    private static final String PREFS_DELIVERED = "vyc_versa_delivered_notifs";
    private static final String PREFS_DEDUP = "vyc_versa_dedup_notifs";
    private static final String KEY_DELIVERED_LIST = "items";
    private static final String KEY_DEDUP_SET = "keys";

    private VycNotificationHelper() {}

    public static boolean hasPostPermission(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, android.Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        return NotificationManagerCompat.from(context).areNotificationsEnabled();
    }

    public static void ensureChannel(Context context) {
        ensureChannels(context);
    }

    public static void ensureChannels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) return;

        createHighChannel(nm, CHANNEL_TIMERS, "Timer Alerts", "Alerts when countdown or Pomodoro timers finish");
        createHighChannel(nm, CHANNEL_CONVERSIONS, "File Conversions", "Alerts when PDF, image, or archive conversions finish");
        createHighChannel(nm, CHANNEL_DOWNLOADS, "File Downloads", "Alerts when converted or exported files finish downloading");
        createHighChannel(nm, CHANNEL_ID, "Vyc Versa Alerts", "General alerts and reminders from Vyc Versa");

        if (nm.getNotificationChannel(CHANNEL_PROGRESS) == null) {
            NotificationChannel progress = new NotificationChannel(
                CHANNEL_PROGRESS,
                "Background Tasks",
                NotificationManager.IMPORTANCE_LOW
            );
            progress.setDescription("Active background conversions and downloads");
            progress.setShowBadge(false);
            nm.createNotificationChannel(progress);
        }

        if (nm.getNotificationChannel(CHANNEL_TIMER_RUNNING) == null) {
            NotificationChannel timerRunning = new NotificationChannel(
                CHANNEL_TIMER_RUNNING,
                "Active Timers (Live)",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            timerRunning.setDescription("Live countdown updates while timers run in the background");
            timerRunning.setSound(null, null);
            timerRunning.enableVibration(false);
            timerRunning.setShowBadge(false);
            timerRunning.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(timerRunning);
        }
    }

    private static void createHighChannel(
        NotificationManager nm,
        String id,
        String name,
        String description
    ) {
        if (nm.getNotificationChannel(id) != null) return;
        NotificationChannel ch = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(description);
        ch.enableVibration(true);
        ch.enableLights(true);
        ch.setLightColor(Color.WHITE);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    private static String resolveChannelId(String channelType) {
        if ("timers".equals(channelType)) return CHANNEL_TIMERS;
        if ("conversions".equals(channelType)) return CHANNEL_CONVERSIONS;
        if ("downloads".equals(channelType)) return CHANNEL_DOWNLOADS;
        return CHANNEL_ID;
    }

    public static int toStableNotifId(String stringId) {
        if (stringId == null || stringId.isEmpty()) {
            return (int) (System.currentTimeMillis() & 0x7FFFFFFF);
        }
        return (stringId.hashCode() & 0x7FFFFFFF) + 100;
    }

    public static synchronized boolean markAndCheckDuplicate(Context context, String dedupKey) {
        if (dedupKey == null || dedupKey.trim().isEmpty()) return false;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_DEDUP, Context.MODE_PRIVATE);
        Set<String> existing = new LinkedHashSet<>(
            prefs.getStringSet(KEY_DEDUP_SET, Collections.emptySet())
        );
        if (existing.contains(dedupKey)) {
            return true;
        }
        existing.add(dedupKey);
        while (existing.size() > 120) {
            String first = existing.iterator().next();
            existing.remove(first);
        }
        prefs.edit().putStringSet(KEY_DEDUP_SET, existing).apply();
        return false;
    }

    public static boolean showNotification(
        Context context,
        String stringId,
        String title,
        String message,
        String source
    ) {
        return showRichNotification(context, stringId, title, message, source, "general", null, null, null, null, null);
    }

    public static boolean showRichNotification(
        Context context,
        String stringId,
        String title,
        String message,
        String source,
        String channelType,
        String toolId,
        String fileUri,
        String fileMime,
        String fileName,
        String dedupKey
    ) {
        if (!hasPostPermission(context)) {
            return false;
        }
        if (markAndCheckDuplicate(context, dedupKey)) {
            return false;
        }
        ensureChannels(context);

        String resolvedChannel = resolveChannelId(channelType);
        int notifId = toStableNotifId(dedupKey != null && !dedupKey.isEmpty() ? dedupKey : stringId);

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (fileUri != null && !fileUri.isEmpty()) {
            openIntent.putExtra("vycAction", "open_download");
            openIntent.putExtra("fileUri", fileUri);
            if (fileMime != null) openIntent.putExtra("fileMime", fileMime);
            if (fileName != null) openIntent.putExtra("fileName", fileName);
        } else if (toolId != null && !toolId.isEmpty()) {
            openIntent.putExtra("vycAction", "open_tool");
            openIntent.putExtra("toolId", toolId);
        } else {
            openIntent.putExtra("vycAction", "open_notifications");
        }
        if (toolId != null && !toolId.isEmpty()) {
            openIntent.putExtra("toolId", toolId);
        }

        int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            pendingFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(context, notifId, openIntent, pendingFlags);

        String safeTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "Vyc Versa";
        String safeMessage = (message != null && !message.trim().isEmpty()) ? message.trim() : "Tap to open Vyc Versa.";

        String category = "timers".equals(channelType)
            ? NotificationCompat.CATEGORY_ALARM
            : NotificationCompat.CATEGORY_STATUS;

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, resolvedChannel)
            .setSmallIcon(R.drawable.ic_vyc_notification)
            .setColor(Color.BLACK)
            .setContentTitle(safeTitle)
            .setContentText(safeMessage)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(safeMessage))
            .setSubText(source != null && !source.isEmpty() ? source : "Vyc Versa")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(category)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setWhen(System.currentTimeMillis())
            .setContentIntent(contentIntent);

        NotificationManagerCompat.from(context).notify(notifId, builder.build());
        return true;
    }

    public static void openDownloadedFileOrDownloads(Context context, String uriStr, String mimeType) {
        if (context == null) return;
        if (uriStr != null && !uriStr.trim().isEmpty()) {
            try {
                Uri uri = Uri.parse(uriStr);
                Intent view = new Intent(Intent.ACTION_VIEW);
                view.setDataAndType(uri, (mimeType != null && !mimeType.isEmpty()) ? mimeType : "*/*");
                view.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                context.startActivity(view);
                return;
            } catch (ActivityNotFoundException ignored) {
                // Fallback to Downloads UI below
            } catch (Exception ignored) {
            }
        }
        try {
            Intent dlIntent = new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS);
            dlIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(dlIntent);
        } catch (Exception ignored) {
        }
    }

    public static void dismissNotification(Context context, String stringId) {
        NotificationManagerCompat.from(context).cancel(toStableNotifId(stringId));
    }

    public static void clearAllNotifications(Context context) {
        NotificationManagerCompat.from(context).cancelAll();
    }

    public static void scheduleNotification(
        Context context,
        String id,
        String title,
        String message,
        long triggerAtMs,
        boolean repeatDaily,
        String source,
        String channelType,
        String toolId
    ) {
        if (id == null || id.isEmpty()) return;
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        long targetMs = Math.max(System.currentTimeMillis() + 1000L, triggerAtMs);

        saveScheduledRecord(context, id, title, message, targetMs, repeatDaily, source, channelType, toolId);

        PendingIntent pi = buildAlarmPendingIntent(
            context,
            id,
            title,
            message,
            repeatDaily,
            source,
            channelType,
            toolId
        );

        boolean canExact = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            canExact = am.canScheduleExactAlarms();
        }
        if (canExact && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, targetMs, pi);
                return;
            } catch (SecurityException ignored) {
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, targetMs, pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, targetMs, pi);
        }
    }

    public static void cancelScheduledNotification(Context context, String id) {
        if (id == null || id.isEmpty()) return;
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = buildAlarmPendingIntent(context, id, "", "", false, "", "general", "");
        if (am != null) {
            am.cancel(pi);
        }
        removeScheduledRecord(context, id);
    }

    public static int getScheduledCount(Context context) {
        return context.getSharedPreferences(PREFS_SCHEDULED, Context.MODE_PRIVATE).getAll().size();
    }

    public static void rescheduleAllFromStorage(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_SCHEDULED, Context.MODE_PRIVATE);
        long now = System.currentTimeMillis();
        for (String key : prefs.getAll().keySet()) {
            String raw = prefs.getString(key, null);
            if (raw == null) continue;
            try {
                JSONObject obj = new JSONObject(raw);
                String id = obj.optString("id", key);
                String title = obj.optString("title", "Vyc Versa");
                String message = obj.optString("message", "");
                long triggerAtMs = obj.optLong("triggerAtMs", now + 60_000L);
                boolean repeatDaily = obj.optBoolean("repeatDaily", false);
                String source = obj.optString("source", "Reminder");
                String channelType = obj.optString("channelType", "general");
                String toolId = obj.optString("toolId", "");

                if (triggerAtMs <= now) {
                    if (repeatDaily) {
                        while (triggerAtMs <= now) {
                            triggerAtMs += 24L * 60L * 60L * 1000L;
                        }
                    } else {
                        // Missed while powered off: fire immediately once
                        showRichNotification(
                            context,
                            id,
                            title,
                            message,
                            source,
                            channelType,
                            toolId,
                            null,
                            null,
                            null,
                            "scheduled:" + id
                        );
                        removeScheduledRecord(context, id);
                        continue;
                    }
                }

                scheduleNotification(context, id, title, message, triggerAtMs, repeatDaily, source, channelType, toolId);
            } catch (Exception ignored) {
            }
        }
    }

    public static void recordDeliveredBackground(
        Context context,
        String id,
        String title,
        String message,
        String source,
        String channelType,
        String toolId,
        long timestamp
    ) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_DELIVERED, Context.MODE_PRIVATE);
            String existing = prefs.getString(KEY_DELIVERED_LIST, "[]");
            JSONArray arr = new JSONArray(existing);
            JSONObject item = new JSONObject();
            item.put("id", id);
            item.put("title", title);
            item.put("message", message);
            item.put("source", source);
            item.put("channelType", channelType);
            item.put("toolId", toolId);
            item.put("timestamp", timestamp);
            arr.put(item);
            prefs.edit().putString(KEY_DELIVERED_LIST, arr.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    public static JSONArray consumeDeliveredBackground(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_DELIVERED, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_DELIVERED_LIST, "[]");
        prefs.edit().remove(KEY_DELIVERED_LIST).apply();
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static PendingIntent buildAlarmPendingIntent(
        Context context,
        String id,
        String title,
        String message,
        boolean repeatDaily,
        String source,
        String channelType,
        String toolId
    ) {
        Intent intent = new Intent(context, VycNotificationReceiver.class);
        intent.putExtra("id", id);
        intent.putExtra("title", title);
        intent.putExtra("message", message);
        intent.putExtra("repeatDaily", repeatDaily);
        intent.putExtra("source", source);
        intent.putExtra("channelType", channelType);
        intent.putExtra("toolId", toolId);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(context, toStableNotifId("alarm:" + id), intent, flags);
    }

    private static void saveScheduledRecord(
        Context context,
        String id,
        String title,
        String message,
        long triggerAtMs,
        boolean repeatDaily,
        String source,
        String channelType,
        String toolId
    ) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("id", id);
            obj.put("title", title);
            obj.put("message", message);
            obj.put("triggerAtMs", triggerAtMs);
            obj.put("repeatDaily", repeatDaily);
            obj.put("source", source);
            obj.put("channelType", channelType);
            obj.put("toolId", toolId);
            context.getSharedPreferences(PREFS_SCHEDULED, Context.MODE_PRIVATE)
                .edit()
                .putString(id, obj.toString())
                .apply();
        } catch (Exception ignored) {
        }
    }

    public static void removeScheduledRecord(Context context, String id) {
        context.getSharedPreferences(PREFS_SCHEDULED, Context.MODE_PRIVATE)
            .edit()
            .remove(id)
            .apply();
    }
}
