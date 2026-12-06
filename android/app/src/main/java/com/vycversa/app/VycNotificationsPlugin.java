package com.vycversa.app;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "VycNotifications",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class VycNotificationsPlugin extends Plugin {

    private static volatile VycNotificationsPlugin activePlugin;
    private static volatile JSObject pendingTapPayload;

    @Override
    public void load() {
        super.load();
        activePlugin = this;
        VycNotificationHelper.ensureChannels(getContext());
    }

    @Override
    protected void handleOnDestroy() {
        if (activePlugin == this) {
            activePlugin = null;
        }
        super.handleOnDestroy();
    }

    public static void handleNotificationIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra("vycAction");
        if (action == null || action.isEmpty()) return;

        JSObject payload = new JSObject();
        payload.put("action", action);
        String toolId = intent.getStringExtra("toolId");
        String fileUri = intent.getStringExtra("fileUri");
        String fileMime = intent.getStringExtra("fileMime");
        String fileName = intent.getStringExtra("fileName");
        if (toolId != null) payload.put("toolId", toolId);
        if (fileUri != null) payload.put("fileUri", fileUri);
        if (fileMime != null) payload.put("fileMime", fileMime);
        if (fileName != null) payload.put("fileName", fileName);

        intent.removeExtra("vycAction");

        VycNotificationsPlugin plugin = activePlugin;
        if (plugin != null) {
            plugin.notifyListeners("notificationTapped", payload, true);
        } else {
            pendingTapPayload = payload;
        }
    }

    public static void notifyIfActive(
        String id,
        String title,
        String message,
        String source,
        String channelType,
        String toolId
    ) {
        VycNotificationsPlugin plugin = activePlugin;
        if (plugin != null) {
            JSObject payload = new JSObject();
            payload.put("id", id);
            payload.put("title", title != null ? title : "Vyc Versa");
            payload.put("message", message != null ? message : "");
            payload.put("source", source != null ? source : "Vyc Versa");
            payload.put("channelType", channelType != null ? channelType : "general");
            payload.put("toolId", toolId != null ? toolId : "");
            payload.put("timestamp", System.currentTimeMillis());
            plugin.notifyListeners("systemNotificationDelivered", payload, true);
        }
    }

    private boolean isIgnoringBatteryOptimizations() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        try {
            PowerManager pm = (PowerManager) getContext().getSystemService(PowerManager.class);
            return pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
        } catch (Exception e) {
            return true;
        }
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("isNative", true);
        ret.put("granted", VycNotificationHelper.hasPostPermission(getContext()));
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        ret.put("scheduledCount", VycNotificationHelper.getScheduledCount(getContext()));
        ret.put("batteryOptimizationIgnored", isIgnoringBatteryOptimizations());
        ret.put("overlayPermission", VycOverlayIslandService.canDraw(getContext()));
        ret.put("overlayEnabled", VycTimerStorage.isOverlayEnabled(getContext()));
        call.resolve(ret);
    }

    public static void emitTimerStateSync() {
        VycNotificationsPlugin plugin = activePlugin;
        if (plugin != null) {
            plugin.notifyListeners("timerStateChanged", new JSObject(), true);
        }
    }

    @PluginMethod
    public void getDeviceInfo(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("manufacturer", Build.MANUFACTURER != null ? Build.MANUFACTURER : "Android");
        ret.put("model", Build.MODEL != null ? Build.MODEL : "Unknown");
        ret.put("osVersion", Build.VERSION.RELEASE != null ? Build.VERSION.RELEASE : "Unknown");
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        call.resolve(ret);
    }

    @PluginMethod
    public void getCapabilities(PluginCall call) {
        try {
            JSONObject caps = VycTimerStorage.getCapabilities(getContext());
            call.resolve(JSObject.fromJSONObject(caps));
        } catch (Exception e) {
            JSObject fallback = new JSObject();
            fallback.put("platform", "android");
            fallback.put("manufacturer", Build.MANUFACTURER != null ? Build.MANUFACTURER : "Android");
            fallback.put("sdkInt", Build.VERSION.SDK_INT);
            call.resolve(fallback);
        }
    }

    @PluginMethod
    public void hasOverlayPermission(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", VycOverlayIslandService.canDraw(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void requestOverlayPermission(PluginCall call) {
        if (VycOverlayIslandService.canDraw(getContext())) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        try {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + getContext().getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            ret.put("granted", false);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Unable to open overlay permission settings.", e);
        }
    }

    @PluginMethod
    public void setOverlayEnabled(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        VycTimerStorage.setOverlayEnabled(getContext(), enabled);
        VycTimerForegroundService.sync(getContext());
        JSObject ret = new JSObject();
        ret.put("enabled", enabled);
        ret.put("overlayPermission", VycOverlayIslandService.canDraw(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void syncTimerActivity(PluginCall call) {
        String id = call.getString("id", "");
        if (id == null || id.isEmpty()) {
            call.reject("Missing timer id");
            return;
        }
        try {
            JSONObject obj = new JSONObject();
            obj.put("id", id);
            obj.put("title", call.getString("title", "Timer"));
            obj.put("type", call.getString("type", "timer"));
            obj.put("toolId", call.getString("toolId", "countdown-timer"));
            obj.put("startTimestamp", call.getLong("startTimestamp", System.currentTimeMillis()));
            obj.put("endTimestamp", call.getLong("endTimestamp", 0L));
            obj.put("durationMs", call.getLong("durationMs", 0L));
            obj.put("remainingMs", call.getLong("remainingMs", 0L));
            obj.put("status", call.getString("status", "running"));
            VycTimerStorage.upsertTimer(getContext(), obj);
            VycTimerForegroundService.sync(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to sync timer activity", e);
        }
    }

    @PluginMethod
    public void getNativeTimers(PluginCall call) {
        JSONArray raw = VycTimerStorage.getAllTimersArray(getContext());
        JSArray out = new JSArray();
        for (int i = 0; i < raw.length(); i++) {
            JSONObject obj = raw.optJSONObject(i);
            if (obj != null) {
                try {
                    out.put(JSObject.fromJSONObject(obj));
                } catch (Exception ignored) {
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("timers", out);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject ret = new JSObject();
            ret.put("granted", VycNotificationHelper.hasPostPermission(getContext()));
            call.resolve(ret);
            return;
        }
        if (VycNotificationHelper.hasPostPermission(getContext())) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsPermsCallback");
    }

    @PermissionCallback
    private void notificationsPermsCallback(PluginCall call) {
        boolean granted =
            getPermissionState("notifications") == PermissionState.GRANTED &&
            VycNotificationHelper.hasPostPermission(getContext());
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void openAppNotificationSettings(PluginCall call) {
        try {
            Intent intent = new Intent();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent.setAction(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            } else {
                intent.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(android.net.Uri.parse("package:" + getContext().getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open notification settings.", e);
        }
    }

    @PluginMethod
    public void openBatteryOptimizationSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open battery optimization settings.", e);
        }
    }

    @PluginMethod
    public void showNotification(PluginCall call) {
        String id = call.getString("id", "vyc-" + System.currentTimeMillis());
        String title = call.getString("title", "Vyc Versa");
        String message = call.getString("message", "");
        String source = call.getString("source", "Vyc Versa");
        String channel = call.getString("channel", "general");
        String toolId = call.getString("toolId", "");
        String fileUri = call.getString("fileUri", "");
        String fileMime = call.getString("fileMime", "");
        String fileName = call.getString("fileName", "");
        String dedupKey = call.getString("dedupKey", "");

        boolean shown = VycNotificationHelper.showRichNotification(
            getContext(),
            id,
            title,
            message,
            source,
            channel,
            toolId,
            fileUri,
            fileMime,
            fileName,
            dedupKey
        );
        JSObject ret = new JSObject();
        ret.put("shown", shown);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleNotification(PluginCall call) {
        String id = call.getString("id", "sched-" + System.currentTimeMillis());
        String title = call.getString("title", "Timer Completed!");
        String message = call.getString("message", "Your timer has finished. Tap to open Vyc Versa.");
        String source = call.getString("source", "Timer");
        String channel = call.getString("channel", "timers");
        String toolId = call.getString("toolId", "");
        long triggerAtMs = call.getLong("triggerAtMs", System.currentTimeMillis() + 5000L);
        boolean repeatDaily = Boolean.TRUE.equals(call.getBoolean("repeatDaily", false));

        VycNotificationHelper.scheduleNotification(
            getContext(),
            id,
            title,
            message,
            triggerAtMs,
            repeatDaily,
            source,
            channel,
            toolId
        );
        JSObject ret = new JSObject();
        ret.put("scheduled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelScheduledNotification(PluginCall call) {
        String id = call.getString("id", "");
        VycNotificationHelper.cancelScheduledNotification(getContext(), id);
        call.resolve();
    }

    @PluginMethod
    public void dismissSystemNotification(PluginCall call) {
        String id = call.getString("id", "");
        VycNotificationHelper.dismissNotification(getContext(), id);
        call.resolve();
    }

    @PluginMethod
    public void clearAllSystemNotifications(PluginCall call) {
        VycNotificationHelper.clearAllNotifications(getContext());
        call.resolve();
    }

    @PluginMethod
    public void startForegroundTask(PluginCall call) {
        String title = call.getString("title", "Vyc Versa");
        String message = call.getString("message", "Processing task...");
        int progress = call.getInt("progress", -1);
        VycBackgroundTaskService.startOrUpdate(getContext(), title, message, progress);
        call.resolve();
    }

    @PluginMethod
    public void stopForegroundTask(PluginCall call) {
        VycBackgroundTaskService.stop(getContext());
        call.resolve();
    }

    @PluginMethod
    public void openDownloadedFile(PluginCall call) {
        String fileUri = call.getString("fileUri", "");
        String fileMime = call.getString("fileMime", "*/*");
        VycNotificationHelper.openDownloadedFileOrDownloads(getContext(), fileUri, fileMime);
        call.resolve();
    }

    @PluginMethod
    public void consumePendingTapAction(PluginCall call) {
        JSObject payload = pendingTapPayload;
        pendingTapPayload = null;
        if (payload != null) {
            call.resolve(payload);
        } else {
            call.resolve(new JSObject());
        }
    }

    @PluginMethod
    public void consumeDeliveredBackgroundNotifications(PluginCall call) {
        JSONArray raw = VycNotificationHelper.consumeDeliveredBackground(getContext());
        JSArray out = new JSArray();
        for (int i = 0; i < raw.length(); i++) {
            JSONObject obj = raw.optJSONObject(i);
            if (obj != null) {
                try {
                    out.put(JSObject.fromJSONObject(obj));
                } catch (Exception ignored) {
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("items", out);
        call.resolve(ret);
    }
}
