package com.vycversa.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import org.json.JSONArray;
import org.json.JSONObject;

public final class VycNotificationHelper {

    public static final String CHANNEL_ID = "vyc_versa_alerts";
    public static final String CHANNEL_NAME = "Vyc Versa Alerts";
    private static final String PREFS_SCHEDULED = "vyc_versa_scheduled_notifs";
    private static final String PREFS_DELIVERED = "vyc_versa_delivered_notifs";
    private static final String KEY_DELIVERED_LIST = "items";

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
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = context.getSystemService(NotificationManager.class);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing == null) {
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("Real-time alerts, timer completions, and reminders from Vyc Versa");
                channel.enableVibration(true);
                channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(channel);
            }
        }
    }

    public static int toStableNotifId(String stringId) {
        if (stringId == null || stringId.isEmpty()) {
            return (int) (System.currentTimeMillis() & 0x7FFFFFFF);
        }
        return (stringId.hashCode() & 0x7FFFFFFF) + 100;
    }

    public static boolean showNotification(
        Context context,
        String stringId,
        String title,
        String message,
        String source
    ) {
        if (!hasPostPermission(context)) {
            return false;
        }
        ensureChannel(context);

        int notifId = toStableNotifId(stringId);

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        openIntent.putExtra("openNotifications", true);

        int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            pendingFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(context, notifId, openIntent, pendingFlags);

        String safeTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "Vyc Versa";
        String safeMessage = (message != null && !message.trim().isEmpty()) ? message.trim() : "Tap to open Vyc Versa";

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_vyc_notification)
            .setColor(Color.BLACK)
            .setContentTitle(safeTitle)
            .setContentText(safeMessage)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(safeMessage))
            .setSubText(source != null && !source.isEmpty() ? source : "Vyc Versa")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setWhen(System.currentTimeMillis())
            .setContentIntent(contentIntent);

        NotificationManagerCompat.from(context).notify(notifId, builder.build());
        return true;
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
        String source
    ) {
        if (id == null || id.isEmpty()) return;
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        long targetMs = Math.max(System.currentTimeMillis() + 1000L, triggerAtMs);

        saveScheduledRecord(context, id, title, message, targetMs, repeatDaily, source);

        PendingIntent pi = buildAlarmPendingIntent(context, id, title, message, repeatDaily, source);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, targetMs, pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, targetMs, pi);
        }
    }

    public static void cancelScheduledNotification(Context context, String id) {
        if (id == null || id.isEmpty()) return;
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = buildAlarmPendingIntent(context, id, "", "", false, "");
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
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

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

                if (triggerAtMs <= now) {
                    if (repeatDaily) {
                        while (triggerAtMs <= now) {
                            triggerAtMs += 24L * 60L * 60L * 1000L;
                        }
                    } else {
                        removeScheduledRecord(context, id);
                        continue;
                    }
                }

                saveScheduledRecord(context, id, title, message, triggerAtMs, repeatDaily, source);
                PendingIntent pi = buildAlarmPendingIntent(context, id, title, message, repeatDaily, source);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                }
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
        String source
    ) {
        Intent intent = new Intent(context, VycNotificationReceiver.class);
        intent.putExtra("id", id);
        intent.putExtra("title", title);
        intent.putExtra("message", message);
        intent.putExtra("repeatDaily", repeatDaily);
        intent.putExtra("source", source);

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
        String source
    ) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("id", id);
            obj.put("title", title);
            obj.put("message", message);
            obj.put("triggerAtMs", triggerAtMs);
            obj.put("repeatDaily", repeatDaily);
            obj.put("source", source);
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
