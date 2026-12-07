package com.vycversa.app;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class VycTimerStorage {

    private static final String PREFS_TIMERS = "vyc_versa_bg_timers";
    private static final String KEY_TIMERS_MAP = "timers_json";
    private static final String KEY_APP_FOREGROUND = "app_in_foreground";
    private static volatile boolean sAppInForeground = false;

    private VycTimerStorage() {}

    public static void setAppInForeground(Context context, boolean inForeground) {
        sAppInForeground = inForeground;
        if (context == null) return;
        context.getSharedPreferences(PREFS_TIMERS, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_APP_FOREGROUND, inForeground)
            .apply();
    }

    public static boolean isAppInForeground(Context context) {
        if (sAppInForeground) return true;
        if (context == null) return false;
        return context.getSharedPreferences(PREFS_TIMERS, Context.MODE_PRIVATE)
            .getBoolean(KEY_APP_FOREGROUND, false);
    }

    public static synchronized JSONObject getAllMap(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_TIMERS, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_TIMERS_MAP, "{}");
        try {
            return new JSONObject(raw);
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private static synchronized void saveAllMap(Context context, JSONObject map) {
        context.getSharedPreferences(PREFS_TIMERS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_TIMERS_MAP, map.toString())
            .apply();
    }

    public static synchronized void upsertTimer(Context context, JSONObject record) {
        if (record == null) return;
        String id = record.optString("id", "");
        if (id.isEmpty()) return;
        try {
            JSONObject map = getAllMap(context);
            map.put(id, record);
            saveAllMap(context, map);
        } catch (Exception ignored) {
        }
    }

    public static synchronized JSONObject getTimer(Context context, String id) {
        if (id == null || id.isEmpty()) return null;
        return getAllMap(context).optJSONObject(id);
    }

    public static synchronized void markCompleted(Context context, String id, long completedAt) {
        if (id == null || id.isEmpty()) return;
        JSONObject map = getAllMap(context);
        JSONObject obj = map.optJSONObject(id);
        if (obj == null) return;
        try {
            obj.put("status", "completed");
            obj.put("remainingMs", 0L);
            obj.put("endTimestamp", 0L);
            obj.put("completedAt", completedAt);
            map.put(id, obj);
            saveAllMap(context, map);
        } catch (Exception ignored) {
        }
    }

    public static synchronized List<JSONObject> getActiveTimers(Context context) {
        JSONObject map = getAllMap(context);
        List<JSONObject> list = new ArrayList<>();
        long now = System.currentTimeMillis();
        boolean dirty = false;

        JSONArray names = map.names();
        if (names == null) return list;

        for (int i = 0; i < names.length(); i++) {
            String key = names.optString(i, "");
            JSONObject obj = map.optJSONObject(key);
            if (obj == null) continue;
            String status = obj.optString("status", "");
            if ("running".equals(status)) {
                long endTs = obj.optLong("endTimestamp", 0L);
                if (endTs > 0 && endTs <= now) {
                    try {
                        obj.put("status", "completed");
                        obj.put("remainingMs", 0L);
                        obj.put("endTimestamp", 0L);
                        obj.put("completedAt", endTs);
                        map.put(key, obj);
                        dirty = true;
                    } catch (Exception ignored) {
                    }
                    continue;
                }
                list.add(obj);
            } else if ("paused".equals(status)) {
                list.add(obj);
            }
        }

        if (dirty) {
            saveAllMap(context, map);
        }
        return list;
    }

    public static JSONObject pickPrimaryActive(Context context) {
        List<JSONObject> active = getActiveTimers(context);
        if (active.isEmpty()) return null;
        for (JSONObject obj : active) {
            if ("running".equals(obj.optString("status"))) return obj;
        }
        return active.get(0);
    }

    public static synchronized JSONArray getAllTimersArray(Context context) {
        JSONObject map = getAllMap(context);
        JSONArray arr = new JSONArray();
        JSONArray names = map.names();
        if (names == null) return arr;

        long now = System.currentTimeMillis();
        boolean dirty = false;

        for (int i = 0; i < names.length(); i++) {
            String key = names.optString(i, "");
            JSONObject obj = map.optJSONObject(key);
            if (obj == null) continue;
            String status = obj.optString("status", "");
            if ("running".equals(status)) {
                long endTs = obj.optLong("endTimestamp", 0L);
                if (endTs > 0 && endTs <= now) {
                    try {
                        obj.put("status", "completed");
                        obj.put("remainingMs", 0L);
                        obj.put("endTimestamp", 0L);
                        obj.put("completedAt", endTs);
                        map.put(key, obj);
                        dirty = true;
                    } catch (Exception ignored) {
                    }
                }
            }
            arr.put(obj);
        }

        if (dirty) {
            saveAllMap(context, map);
        }
        return arr;
    }

    public static String formatRemaining(long remainingMs) {
        long totalSec = Math.max(0L, (remainingMs + 999L) / 1000L);
        long hrs = totalSec / 3600L;
        long mins = (totalSec % 3600L) / 60L;
        long secs = totalSec % 60L;
        if (hrs > 0) {
            return String.format(Locale.US, "%02d:%02d:%02d", hrs, mins, secs);
        }
        return String.format(Locale.US, "%02d:%02d", mins, secs);
    }

    public static void restoreAfterBoot(Context context) {
        if (context == null) return;
        List<JSONObject> active = getActiveTimers(context);
        long now = System.currentTimeMillis();
        for (JSONObject obj : active) {
            if (!"running".equals(obj.optString("status"))) continue;
            String id = obj.optString("id", "");
            String title = obj.optString("title", "Timer");
            String toolId = obj.optString("toolId", "countdown-timer");
            long endTs = obj.optLong("endTimestamp", 0L);
            if (!id.isEmpty() && endTs > now) {
                VycNotificationHelper.scheduleNotification(
                    context,
                    "timer:" + id,
                    "Timer Completed!",
                    title + " has finished. Tap to open Vyc Versa.",
                    endTs,
                    false,
                    title,
                    "timers",
                    toolId
                );
            }
        }
        if (!active.isEmpty()) {
            VycTimerForegroundService.sync(context);
        }
    }
}
