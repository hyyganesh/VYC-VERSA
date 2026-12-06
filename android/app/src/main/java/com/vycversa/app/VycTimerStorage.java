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
    private static final String KEY_OVERLAY_ENABLED = "overlay_enabled";

    private VycTimerStorage() {}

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

    public static synchronized void removeTimer(Context context, String id) {
        if (id == null || id.isEmpty()) return;
        JSONObject map = getAllMap(context);
        map.remove(id);
        saveAllMap(context, map);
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

    public static JSONArray getAllTimersArray(Context context) {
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
            if ("running".equals(obj.optString("status"))) {
                long endTs = obj.optLong("endTimestamp", 0L);
                if (endTs > 0 && endTs <= now) {
                    try {
                        obj.put("status", "completed");
                        obj.put("remainingMs", 0L);
                        obj.put("completedAt", endTs);
                        map.put(key, obj);
                        dirty = true;
                    } catch (Exception ignored) {
                    }
                }
            }
            arr.put(obj);
        }
        if (dirty) saveAllMap(context, map);
        return arr;
    }

    public static void setOverlayEnabled(Context context, boolean enabled) {
        context.getSharedPreferences(PREFS_TIMERS, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_OVERLAY_ENABLED, enabled)
            .apply();
    }

    public static boolean isOverlayEnabled(Context context) {
        return context.getSharedPreferences(PREFS_TIMERS, Context.MODE_PRIVATE)
            .getBoolean(KEY_OVERLAY_ENABLED, false);
    }

    public static String formatRemaining(long ms) {
        long totalSec = Math.max(0L, (ms + 999L) / 1000L);
        long hr = totalSec / 3600L;
        long min = (totalSec % 3600L) / 60L;
        long sec = totalSec % 60L;
        if (hr > 0) {
            return String.format(Locale.US, "%d:%02d:%02d", hr, min, sec);
        }
        return String.format(Locale.US, "%02d:%02d", min, sec);
    }

    public static void restoreAfterBoot(Context context) {
        List<JSONObject> active = getActiveTimers(context);
        long now = System.currentTimeMillis();
        for (JSONObject obj : active) {
            if ("running".equals(obj.optString("status"))) {
                String id = obj.optString("id", "");
                String title = obj.optString("title", "Timer Completed!");
                String toolId = obj.optString("toolId", "countdown-timer");
                long endTs = obj.optLong("endTimestamp", now + 1000L);
                VycNotificationHelper.scheduleNotification(
                    context,
                    "timer:" + id,
                    "Timer Completed!",
                    "Your timer has finished. Tap to open Vyc Versa.",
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
