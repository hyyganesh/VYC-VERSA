package com.vycversa.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "VycIcon")
public class VycIconPlugin extends Plugin {

    private static final String ALIAS_DARK = "com.vycversa.app.MainActivityDark";
    private static final String ALIAS_LIGHT = "com.vycversa.app.MainActivityLight";

    private String resolveActiveMode(Context context) {
        try {
            PackageManager pm = context.getPackageManager();
            int lightState = pm.getComponentEnabledSetting(new ComponentName(context, ALIAS_LIGHT));
            if (lightState == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
                return "light";
            }
        } catch (Throwable ignored) {
            // Fall back cleanly to default dark alias
        }
        return "dark";
    }

    @PluginMethod
    public void getLauncherIconMode(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("mode", resolveActiveMode(getContext()));
        ret.put("supported", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void setLauncherIconMode(PluginCall call) {
        String requested = call.getString("mode", "dark");
        boolean wantLight = "light".equalsIgnoreCase(requested);
        Context context = getContext();

        try {
            PackageManager pm = context.getPackageManager();
            ComponentName darkAlias = new ComponentName(context, ALIAS_DARK);
            ComponentName lightAlias = new ComponentName(context, ALIAS_LIGHT);

            int darkState = pm.getComponentEnabledSetting(darkAlias);
            int lightState = pm.getComponentEnabledSetting(lightAlias);

            boolean alreadySet = wantLight
                ? (lightState == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                    && darkState == PackageManager.COMPONENT_ENABLED_STATE_DISABLED)
                : (darkState != PackageManager.COMPONENT_ENABLED_STATE_DISABLED
                    && lightState != PackageManager.COMPONENT_ENABLED_STATE_ENABLED);

            if (alreadySet) {
                JSObject ret = new JSObject();
                ret.put("supported", true);
                ret.put("changed", false);
                ret.put("mode", wantLight ? "light" : "dark");
                call.resolve(ret);
                return;
            }

            // Enable target alias first before disabling previous alias to keep launcher state valid.
            if (wantLight) {
                pm.setComponentEnabledSetting(
                    lightAlias,
                    PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                    PackageManager.DONT_KILL_APP
                );
                pm.setComponentEnabledSetting(
                    darkAlias,
                    PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP
                );
            } else {
                pm.setComponentEnabledSetting(
                    darkAlias,
                    PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                    PackageManager.DONT_KILL_APP
                );
                pm.setComponentEnabledSetting(
                    lightAlias,
                    PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP
                );
            }

            JSObject ret = new JSObject();
            ret.put("supported", true);
            ret.put("changed", true);
            ret.put("mode", wantLight ? "light" : "dark");
            call.resolve(ret);
        } catch (Throwable err) {
            JSObject ret = new JSObject();
            ret.put("supported", false);
            ret.put("changed", false);
            ret.put("mode", resolveActiveMode(context));
            call.resolve(ret);
        }
    }
}
