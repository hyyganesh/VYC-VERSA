# Keep Capacitor and Vyc Versa native bridge/service classes intact under R8
-keepattributes *Annotation*
-keep class com.vycversa.app.** { *; }
-keepclassmembers class com.vycversa.app.** {
    @android.webkit.JavascriptInterface <methods>;
    @com.getcapacitor.PluginMethod <methods>;
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    *;
}
