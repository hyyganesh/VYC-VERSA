package com.vycversa.app;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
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

    @Override
    public void load() {
        super.load();
        activePlugin = this;
        VycNotificationHelper.ensureChannel(getContext());
    }

    @Override
    protected void handleOnDestroy() {
        if (activePlugin == this) {
            activePlugin = null;
        }
        super.handleOnDestroy();
    }

    public static void notifyIfActive(String id, String title, String message, String source) {
        VycNotificationsPlugin plugin = activePlugin;
        if (plugin != null) {
            JSObject payload = new JSObject();
            payload.put("id", id);
            payload.put("title", title != null ? title : "Vyc Versa");
            payload.put("message", message != null ? message : "");
            payload.put("source", source != null ? source : "Reminder");
            payload.put("timestamp", System.currentTimeMillis());
            plugin.notifyListeners("systemNotificationDelivered", payload, true);
        }
    }

    public void emitOpenNotificationCenter() {
        notifyListeners("openNotificationCenter", new JSObject(), true);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("isNative", true);
        ret.put("granted", VycNotificationHelper.hasPostPermission(getContext()));
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        ret.put("scheduledCount", VycNotificationHelper.getScheduledCount(getContext()));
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
    public void showNotification(PluginCall call) {
        String id = call.getString("id", "vyc-" + System.currentTimeMillis());
        String title = call.getString("title", "Vyc Versa");
        String message = call.getString("message", "");
        String source = call.getString("source", "Vyc Versa");

        boolean shown = VycNotificationHelper.showNotification(getContext(), id, title, message, source);
        JSObject ret = new JSObject();
        ret.put("shown", shown);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleNotification(PluginCall call) {
        String id = call.getString("id", "sched-" + System.currentTimeMillis());
        String title = call.getString("title", "Vyc Versa");
        String message = call.getString("message", "");
        String source = call.getString("source", "Reminder");
        long triggerAtMs = call.getLong("triggerAtMs", System.currentTimeMillis() + 5000L);
        boolean repeatDaily = Boolean.TRUE.equals(call.getBoolean("repeatDaily", false));

        VycNotificationHelper.scheduleNotification(
            getContext(),
            id,
            title,
            message,
            triggerAtMs,
            repeatDaily,
            source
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
