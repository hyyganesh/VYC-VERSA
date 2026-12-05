package com.vycversa.app;

import android.Manifest;
import android.app.ActivityManager;
import android.app.AppOpsManager;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Environment;
import android.os.Process;
import android.os.StatFs;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@CapacitorPlugin(
    name = "VycSystem",
    permissions = {
        @Permission(
            alias = "location",
            strings = {
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            }
        ),
        @Permission(
            alias = "bluetooth",
            strings = { Manifest.permission.BLUETOOTH_CONNECT }
        )
    }
)
public class VycSystemPlugin extends Plugin {

    @Override
    public void load() {
        super.load();
        VycNotificationListenerService.setPlugin(this);
    }

    @Override
    protected void handleOnDestroy() {
        VycNotificationListenerService.setPlugin(null);
        super.handleOnDestroy();
    }

    public void emitNotificationPosted(JSObject payload) {
        notifyListeners("notificationPosted", payload, true);
    }

    public void emitNotificationRemoved(String key) {
        JSObject data = new JSObject();
        data.put("key", key);
        notifyListeners("notificationRemoved", data, true);
    }

    public void emitListenerStateChanged(boolean connected) {
        JSObject data = new JSObject();
        data.put("connected", connected);
        notifyListeners("notificationListenerChanged", data, true);
    }

    private boolean hasNotificationAccess() {
        String flat = Settings.Secure.getString(
            getContext().getContentResolver(),
            "enabled_notification_listeners"
        );
        if (flat == null || flat.isEmpty()) return false;
        ComponentName cn = VycNotificationListenerService.getComponentName(getContext());
        return flat.contains(cn.flattenToString()) || flat.contains(cn.flattenToShortString());
    }

    private boolean hasUsageAccess() {
        try {
            AppOpsManager appOps = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
            if (appOps == null) return false;
            int mode = appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                getContext().getPackageName()
            );
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Exception e) {
            return false;
        }
    }

    private boolean hasBluetoothPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        return ContextCompat.checkSelfPermission(
            getContext(),
            Manifest.permission.BLUETOOTH_CONNECT
        ) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasLocationPermission() {
        return ContextCompat.checkSelfPermission(
            getContext(),
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED;
    }

    @PluginMethod
    public void getPermissionsStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("isNative", true);
        ret.put("notificationAccess", hasNotificationAccess());
        ret.put("listenerConnected", VycNotificationListenerService.getInstance() != null);
        ret.put("usageAccess", hasUsageAccess());
        ret.put("bluetoothPermission", hasBluetoothPermission());
        ret.put("locationPermission", hasLocationPermission());
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationAccessSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open notification listener settings.", e);
        }
    }

    @PluginMethod
    public void openUsageAccessSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open usage access settings.", e);
        }
    }

    @PluginMethod
    public void openBluetoothSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open Bluetooth settings.", e);
        }
    }

    @PluginMethod
    public void requestBluetoothPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || hasBluetoothPermission()) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("bluetooth", call, "bluetoothPermsCallback");
    }

    @PermissionCallback
    private void bluetoothPermsCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("bluetooth") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestLocationPermission(PluginCall call) {
        if (hasLocationPermission()) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("location", call, "locationPermsCallback");
    }

    @PermissionCallback
    private void locationPermsCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("location") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void getActiveNotifications(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", hasNotificationAccess());
        ret.put("connected", VycNotificationListenerService.getInstance() != null);
        ret.put("notifications", VycNotificationListenerService.getSerializedActiveNotifications(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void dismissNotification(PluginCall call) {
        String key = call.getString("key", "");
        boolean ok = VycNotificationListenerService.dismissKey(key);
        JSObject ret = new JSObject();
        ret.put("dismissed", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void clearAllNotifications(PluginCall call) {
        VycNotificationListenerService.dismissAll();
        call.resolve();
    }

    @PluginMethod
    public void getSystemTelemetry(PluginCall call) {
        JSObject root = new JSObject();
        root.put("battery", readBattery());
        root.put("storage", readStorage());
        root.put("ram", readRam());
        root.put("wifi", readWifi());
        root.put("bluetooth", readBluetooth());
        root.put("media", readActiveMedia());
        root.put("screenTime", readScreenTime());
        root.put("notificationAccess", hasNotificationAccess());
        root.put("usageAccess", hasUsageAccess());
        call.resolve(root);
    }

    @PluginMethod
    public void mediaControl(PluginCall call) {
        String action = call.getString("action", "");
        if (!hasNotificationAccess()) {
            call.reject("Notification access is required to control active media sessions.");
            return;
        }
        try {
            MediaSessionManager msm = (MediaSessionManager) getContext().getSystemService(Context.MEDIA_SESSION_SERVICE);
            if (msm == null) {
                call.reject("MediaSessionManager unavailable.");
                return;
            }
            List<MediaController> controllers = msm.getActiveSessions(
                VycNotificationListenerService.getComponentName(getContext())
            );
            if (controllers == null || controllers.isEmpty()) {
                call.reject("No active media session found.");
                return;
            }
            MediaController controller = pickBestController(controllers);
            MediaController.TransportControls controls = controller.getTransportControls();
            if ("playPause".equals(action)) {
                PlaybackState ps = controller.getPlaybackState();
                if (ps != null && ps.getState() == PlaybackState.STATE_PLAYING) {
                    controls.pause();
                } else {
                    controls.play();
                }
            } else if ("next".equals(action)) {
                controls.skipToNext();
            } else if ("previous".equals(action)) {
                controls.skipToPrevious();
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to control media playback.", e);
        }
    }

    private MediaController pickBestController(List<MediaController> controllers) {
        for (MediaController c : controllers) {
            PlaybackState ps = c.getPlaybackState();
            if (ps != null && ps.getState() == PlaybackState.STATE_PLAYING) {
                return c;
            }
        }
        return controllers.get(0);
    }

    private JSObject readBattery() {
        JSObject obj = new JSObject();
        try {
            IntentFilter filter = new IntentFilter(Intent.ACTION_BATTERY_CHANGED);
            Intent intent = getContext().registerReceiver(null, filter);
            if (intent == null) {
                obj.put("supported", false);
                return obj;
            }
            int level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
            int scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
            int status = intent.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
            int plugged = intent.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0);
            int tempTenths = intent.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0);

            int pct = (level >= 0 && scale > 0) ? Math.round((level * 100f) / scale) : -1;
            boolean charging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                status == BatteryManager.BATTERY_STATUS_FULL;
            String source = plugged == BatteryManager.BATTERY_PLUGGED_AC
                ? "AC"
                : plugged == BatteryManager.BATTERY_PLUGGED_USB
                    ? "USB"
                    : plugged == BatteryManager.BATTERY_PLUGGED_WIRELESS
                        ? "Wireless"
                        : "Battery";

            obj.put("supported", pct >= 0);
            obj.put("level", pct);
            obj.put("charging", charging);
            obj.put("source", source);
            obj.put("temperatureC", Math.round((tempTenths / 10.0) * 10.0) / 10.0);
        } catch (Exception e) {
            obj.put("supported", false);
        }
        return obj;
    }

    private JSObject readStorage() {
        JSObject obj = new JSObject();
        try {
            StatFs stat = new StatFs(Environment.getDataDirectory().getPath());
            long total = stat.getTotalBytes();
            long avail = stat.getAvailableBytes();
            long used = Math.max(0L, total - avail);
            obj.put("supported", total > 0);
            obj.put("totalBytes", total);
            obj.put("availableBytes", avail);
            obj.put("usedBytes", used);
        } catch (Exception e) {
            obj.put("supported", false);
        }
        return obj;
    }

    private JSObject readRam() {
        JSObject obj = new JSObject();
        try {
            ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
            if (am == null) {
                obj.put("supported", false);
                return obj;
            }
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(mi);
            long total = mi.totalMem;
            long avail = mi.availMem;
            long used = Math.max(0L, total - avail);
            obj.put("supported", total > 0);
            obj.put("totalBytes", total);
            obj.put("availableBytes", avail);
            obj.put("usedBytes", used);
            obj.put("lowMemory", mi.lowMemory);
        } catch (Exception e) {
            obj.put("supported", false);
        }
        return obj;
    }

    private JSObject readWifi() {
        JSObject obj = new JSObject();
        obj.put("supported", true);
        try {
            ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            boolean wifiConnected = false;
            if (cm != null) {
                Network active = cm.getActiveNetwork();
                if (active != null) {
                    NetworkCapabilities caps = cm.getNetworkCapabilities(active);
                    wifiConnected = caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI);
                }
            }
            obj.put("connected", wifiConnected);

            WifiManager wm = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) {
                obj.put("enabled", wm.isWifiEnabled());
                if (wifiConnected) {
                    WifiInfo info = wm.getConnectionInfo();
                    if (info != null) {
                        String rawSsid = info.getSSID();
                        String ssid = (rawSsid != null && !"<unknown ssid>".equals(rawSsid))
                            ? rawSsid.replace("\"", "")
                            : (hasLocationPermission() ? "Connected Wi-Fi" : "Connected (Grant Location for SSID)");
                        obj.put("ssid", ssid);
                        obj.put("linkSpeedMbps", info.getLinkSpeed());
                        obj.put("rssi", info.getRssi());
                        obj.put("frequencyMhz", info.getFrequency());
                    }
                }
            }
        } catch (Exception e) {
            obj.put("connected", false);
        }
        return obj;
    }

    private JSObject readBluetooth() {
        JSObject obj = new JSObject();
        try {
            BluetoothManager bm = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
            BluetoothAdapter adapter = bm != null ? bm.getAdapter() : null;
            if (adapter == null) {
                obj.put("supported", false);
                return obj;
            }
            obj.put("supported", true);
            boolean perm = hasBluetoothPermission();
            obj.put("permissionGranted", perm);
            obj.put("enabled", adapter.isEnabled());
            if (perm) {
                try {
                    obj.put("name", adapter.getName());
                    obj.put("pairedCount", adapter.getBondedDevices() != null ? adapter.getBondedDevices().size() : 0);
                } catch (SecurityException se) {
                    obj.put("permissionGranted", false);
                }
            }
        } catch (Exception e) {
            obj.put("supported", false);
        }
        return obj;
    }

    private JSObject readActiveMedia() {
        JSObject obj = new JSObject();
        boolean granted = hasNotificationAccess();
        obj.put("supported", true);
        obj.put("permissionGranted", granted);
        obj.put("active", false);
        if (!granted) return obj;

        try {
            MediaSessionManager msm = (MediaSessionManager) getContext().getSystemService(Context.MEDIA_SESSION_SERVICE);
            if (msm == null) return obj;
            List<MediaController> controllers = msm.getActiveSessions(
                VycNotificationListenerService.getComponentName(getContext())
            );
            if (controllers == null || controllers.isEmpty()) return obj;

            MediaController controller = pickBestController(controllers);
            MediaMetadata meta = controller.getMetadata();
            PlaybackState ps = controller.getPlaybackState();
            boolean playing = ps != null && ps.getState() == PlaybackState.STATE_PLAYING;

            String title = meta != null ? meta.getString(MediaMetadata.METADATA_KEY_TITLE) : null;
            String artist = meta != null ? meta.getString(MediaMetadata.METADATA_KEY_ARTIST) : null;
            String album = meta != null ? meta.getString(MediaMetadata.METADATA_KEY_ALBUM) : null;

            obj.put("active", title != null || playing);
            obj.put("playing", playing);
            obj.put("title", title != null ? title : "Active Media");
            obj.put("artist", artist != null ? artist : controller.getPackageName());
            obj.put("album", album != null ? album : "");
            obj.put("packageName", controller.getPackageName());
        } catch (Exception ignored) {
        }
        return obj;
    }

    private JSObject readScreenTime() {
        JSObject obj = new JSObject();
        boolean granted = hasUsageAccess();
        obj.put("supported", true);
        obj.put("permissionGranted", granted);
        if (!granted) return obj;

        try {
            UsageStatsManager usm = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
            if (usm == null) return obj;

            Calendar cal = Calendar.getInstance();
            cal.set(Calendar.HOUR_OF_DAY, 0);
            cal.set(Calendar.MINUTE, 0);
            cal.set(Calendar.SECOND, 0);
            cal.set(Calendar.MILLISECOND, 0);
            long start = cal.getTimeInMillis();
            long end = System.currentTimeMillis();

            List<UsageStats> stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, start, end);
            if (stats == null) return obj;

            Map<String, Long> totals = new HashMap<>();
            for (UsageStats u : stats) {
                if (u != null && u.getTotalTimeInForeground() > 0) {
                    String pkg = u.getPackageName();
                    totals.put(pkg, Math.max(totals.getOrDefault(pkg, 0L), u.getTotalTimeInForeground()));
                }
            }

            long grandTotal = 0L;
            List<Map.Entry<String, Long>> entries = new ArrayList<>(totals.entrySet());
            Collections.sort(entries, (a, b) -> Long.compare(b.getValue(), a.getValue()));

            PackageManager pm = getContext().getPackageManager();
            JSArray topApps = new JSArray();
            for (Map.Entry<String, Long> entry : entries) {
                grandTotal += entry.getValue();
                if (topApps.length() < 4) {
                    String label = entry.getKey();
                    try {
                        ApplicationInfo ai = pm.getApplicationInfo(entry.getKey(), 0);
                        CharSequence cs = pm.getApplicationLabel(ai);
                        if (cs != null) label = cs.toString();
                    } catch (Exception ignored) {
                    }
                    JSObject appObj = new JSObject();
                    appObj.put("name", label);
                    appObj.put("ms", entry.getValue());
                    topApps.put(appObj);
                }
            }

            obj.put("totalMsToday", grandTotal);
            obj.put("topApps", topApps);
        } catch (Exception ignored) {
        }
        return obj;
    }
}
