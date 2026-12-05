package com.vycversa.app;

import android.app.Notification;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.io.ByteArrayOutputStream;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

public class VycNotificationListenerService extends NotificationListenerService {

    private static volatile VycNotificationListenerService instance;
    private static volatile VycSystemPlugin pluginRef;
    private static final Set<String> dismissedKeys = Collections.synchronizedSet(new LinkedHashSet<>());
    private static final ConcurrentHashMap<String, String> iconCache = new ConcurrentHashMap<>();

    public static void setPlugin(VycSystemPlugin plugin) {
        pluginRef = plugin;
    }

    public static VycNotificationListenerService getInstance() {
        return instance;
    }

    public static ComponentName getComponentName(Context context) {
        return new ComponentName(context, VycNotificationListenerService.class);
    }

    public static void markDismissed(String key) {
        if (key != null && !key.isEmpty()) {
            dismissedKeys.add(key);
            if (dismissedKeys.size() > 300) {
                String first = dismissedKeys.iterator().next();
                dismissedKeys.remove(first);
            }
        }
    }

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        instance = this;
        VycSystemPlugin p = pluginRef;
        if (p != null) {
            p.emitListenerStateChanged(true);
        }
    }

    @Override
    public void onListenerDisconnected() {
        super.onListenerDisconnected();
        if (instance == this) {
            instance = null;
        }
        VycSystemPlugin p = pluginRef;
        if (p != null) {
            p.emitListenerStateChanged(false);
        }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        if (getPackageName().equals(sbn.getPackageName())) return;
        Notification notif = sbn.getNotification();
        if (notif == null) return;
        if ((notif.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

        // If Android reposts a new update with same key, allow it to surface
        dismissedKeys.remove(sbn.getKey());

        JSObject payload = serializeNotification(this, sbn);
        if (payload == null) return;

        VycSystemPlugin p = pluginRef;
        if (p != null) {
            p.emitNotificationPosted(payload);
        }
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        if (sbn == null) return;
        String key = sbn.getKey();
        if (key == null) return;
        dismissedKeys.add(key);
        VycSystemPlugin p = pluginRef;
        if (p != null) {
            p.emitNotificationRemoved(key);
        }
    }

    public static JSArray getSerializedActiveNotifications(Context context) {
        JSArray list = new JSArray();
        VycNotificationListenerService svc = instance;
        if (svc == null) return list;

        StatusBarNotification[] active;
        try {
            active = svc.getActiveNotifications();
        } catch (Exception e) {
            return list;
        }
        if (active == null) return list;

        for (StatusBarNotification sbn : active) {
            if (sbn == null) continue;
            if (context.getPackageName().equals(sbn.getPackageName())) continue;
            if (dismissedKeys.contains(sbn.getKey())) continue;
            Notification notif = sbn.getNotification();
            if (notif == null || (notif.flags & Notification.FLAG_GROUP_SUMMARY) != 0) continue;

            JSObject obj = serializeNotification(context, sbn);
            if (obj != null) {
                list.put(obj);
            }
        }
        return list;
    }

    public static boolean dismissKey(String key) {
        if (key == null || key.isEmpty()) return false;
        markDismissed(key);
        VycNotificationListenerService svc = instance;
        if (svc == null) return false;
        try {
            svc.cancelNotification(key);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public static void dismissAll() {
        VycNotificationListenerService svc = instance;
        if (svc == null) return;
        try {
            StatusBarNotification[] active = svc.getActiveNotifications();
            if (active != null) {
                for (StatusBarNotification sbn : active) {
                    if (sbn != null && !svc.getPackageName().equals(sbn.getPackageName())) {
                        markDismissed(sbn.getKey());
                        try {
                            svc.cancelNotification(sbn.getKey());
                        } catch (Exception ignored) {
                        }
                    }
                }
            }
        } catch (Exception ignored) {
        }
    }

    private static JSObject serializeNotification(Context context, StatusBarNotification sbn) {
        Notification notif = sbn.getNotification();
        if (notif == null) return null;
        Bundle extras = notif.extras;
        if (extras == null) return null;

        CharSequence titleCs = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence bigTextCs = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
        CharSequence textCs = bigTextCs != null ? bigTextCs : extras.getCharSequence(Notification.EXTRA_TEXT);

        String title = titleCs != null ? titleCs.toString().trim() : "";
        String message = textCs != null ? textCs.toString().trim() : "";
        if (title.isEmpty() && message.isEmpty()) return null;

        String pkg = sbn.getPackageName();
        PackageManager pm = context.getPackageManager();
        String appName = pkg;
        try {
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            CharSequence label = pm.getApplicationLabel(ai);
            if (label != null) appName = label.toString();
        } catch (Exception ignored) {
        }

        String appIcon = getCachedAppIconDataUrl(pm, pkg);

        JSObject obj = new JSObject();
        obj.put("key", sbn.getKey());
        obj.put("packageName", pkg);
        obj.put("appName", appName);
        obj.put("appIcon", appIcon);
        obj.put("title", title.isEmpty() ? appName : title);
        obj.put("message", message);
        obj.put("timestamp", sbn.getPostTime());
        obj.put("ongoing", (notif.flags & Notification.FLAG_ONGOING_EVENT) != 0);
        return obj;
    }

    private static String getCachedAppIconDataUrl(PackageManager pm, String pkg) {
        String cached = iconCache.get(pkg);
        if (cached != null) return cached;
        try {
            Drawable drawable = pm.getApplicationIcon(pkg);
            int size = 64;
            Bitmap bitmap;
            if (drawable instanceof BitmapDrawable && ((BitmapDrawable) drawable).getBitmap() != null) {
                Bitmap raw = ((BitmapDrawable) drawable).getBitmap();
                bitmap = Bitmap.createScaledBitmap(raw, size, size, true);
            } else {
                bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
                Canvas canvas = new Canvas(bitmap);
                drawable.setBounds(0, 0, canvas.getWidth(), canvas.getHeight());
                drawable.draw(canvas);
            }
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 90, baos);
            String dataUrl = "data:image/png;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
            if (iconCache.size() < 80) {
                iconCache.put(pkg, dataUrl);
            }
            return dataUrl;
        } catch (Exception e) {
            return "";
        }
    }
}
