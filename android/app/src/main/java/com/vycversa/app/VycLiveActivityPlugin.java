package com.vycversa.app;

import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

@CapacitorPlugin(name = "VycLiveActivity")
public class VycLiveActivityPlugin extends Plugin {

    @PluginMethod
    public void getCapabilities(PluginCall call) {
        String manufacturer = Build.MANUFACTURER != null ? Build.MANUFACTURER : "Unknown";
        String brand = Build.BRAND != null ? Build.BRAND : "";
        String lowerMfg = (manufacturer + " " + brand).toLowerCase(Locale.US);
        boolean isVivoOrigin = lowerMfg.contains("vivo") || lowerMfg.contains("iqoo");
        boolean supportsLiveUpdates = Build.VERSION.SDK_INT >= 36;

        JSObject ret = new JSObject();
        ret.put("manufacturer", manufacturer);
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        ret.put("isVivoOriginOsDevice", isVivoOrigin);
        ret.put("supportsAndroidLiveUpdates", supportsLiveUpdates);
        ret.put("supportsDynamicIsland", false);
        call.resolve(ret);
    }

    @PluginMethod
    public void refreshWidgets(PluginCall call) {
        int updated = VycWidgetHelper.refreshAllWidgets(getContext().getApplicationContext());
        JSObject ret = new JSObject();
        ret.put("updated", updated);
        call.resolve(ret);
    }
}
