package com.vycversa.app;

import android.Manifest;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(VycNotificationsPlugin.class);
        registerPlugin(VycIconPlugin.class);
        registerPlugin(VycSqlitePlugin.class);
        registerPlugin(VycSecureStoragePlugin.class);
        registerPlugin(VycLiveActivityPlugin.class);
        registerPlugin(VycFileManagerPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new VycDownloadBridge(), "VycDownloadBridge");
            this.bridge.getWebView().addJavascriptInterface(new VycAppBridge(), "VycAppBridge");
        }
        VycNotificationsPlugin.handleNotificationIntent(getIntent());

        // Intercept system hardware Back button and Android predictive/edge-swipe Back gestures
        // directly at the Activity dispatcher so navigation stays in sync with the JS stack.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                dispatchBackToWebApp();
            }
        });
    }

    private void dispatchBackToWebApp() {
        if (this.bridge == null || this.bridge.getWebView() == null) {
            // Keep the Activity alive while the WebView initializes; a subsequent
            // Back press will be delivered once the app's listener is ready.
            return;
        }
        this.bridge.getWebView().post(() -> {
            if (this.bridge != null && this.bridge.getWebView() != null) {
                this.bridge.getWebView().evaluateJavascript(
                    "window.dispatchEvent(new Event('vycNativeBack'));",
                    null
                );
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        VycTimerStorage.setAppInForeground(this, true);
    }

    @Override
    public void onPause() {
        VycTimerStorage.setAppInForeground(this, false);
        super.onPause();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        VycNotificationsPlugin.handleNotificationIntent(intent);
    }

    private class VycAppBridge {
        @JavascriptInterface
        public boolean requestAudioPermission() {
            if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                    == PackageManager.PERMISSION_GRANTED) {
                return true;
            }
            runOnUiThread(() -> ActivityCompat.requestPermissions(
                MainActivity.this,
                new String[] { Manifest.permission.RECORD_AUDIO },
                9402
            ));
            return false;
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> {
                try {
                    finishAffinity();
                    finishAndRemoveTask();
                } catch (Throwable ignored) {
                    try {
                        finish();
                    } catch (Throwable ignored2) {
                        // Ignore
                    }
                }
            });
        }
    }

    private class VycDownloadBridge {
        @JavascriptInterface
        public String saveImageToPictures(String base64Data, String filename, String mimeType) {
            try {
                byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                if (bytes.length == 0) {
                    return "ERROR:Generated image file was empty";
                }
                String safeName = (filename == null || filename.trim().isEmpty())
                    ? "vyc-image.png"
                    : filename.replaceAll("[\\\\/:*?\"<>|]", "_");
                String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                    ? "image/png"
                    : mimeType;

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Images.Media.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Images.Media.MIME_TYPE, safeMime);
                    values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/VycVersa");
                    values.put(MediaStore.Images.Media.IS_PENDING, 1);

                    Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) {
                        return "ERROR:Unable to create MediaStore image entry";
                    }
                    try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                        if (out == null) {
                            return "ERROR:Unable to open Pictures output stream";
                        }
                        out.write(bytes);
                    }
                    values.clear();
                    values.put(MediaStore.Images.Media.IS_PENDING, 0);
                    getContentResolver().update(uri, values, null, null);
                    return "OK:" + uri.toString() + "|Pictures/VycVersa/" + safeName;
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
                    if (dir == null) dir = getFilesDir();
                    File outDir = new File(dir, "VycVersa");
                    if (!outDir.exists()) outDir.mkdirs();
                    File outFile = new File(outDir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                    }
                    Uri fileUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        outFile
                    );
                    return "OK:" + fileUri.toString() + "|" + outFile.getAbsolutePath();
                }
            } catch (Exception e) {
                return "ERROR:" + (e.getMessage() != null ? e.getMessage() : "Picture save failed");
            }
        }

        @JavascriptInterface
        public String saveFile(String base64Data, String filename, String mimeType) {
            boolean showProgress = false;
            try {
                byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                String safeName = (filename == null || filename.trim().isEmpty())
                    ? "vyc-export.bin"
                    : filename.replaceAll("[\\\\/:*?\"<>|]", "_");
                String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                    ? "application/octet-stream"
                    : mimeType;

                if (bytes.length >= 64 * 1024) {
                    showProgress = true;
                    VycBackgroundTaskService.startOrUpdate(
                        MainActivity.this,
                        "Downloading File...",
                        "Saving " + safeName,
                        15
                    );
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/VycVersa");
                    values.put(MediaStore.Downloads.IS_PENDING, 1);

                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) {
                        return "ERROR:Unable to create download entry";
                    }
                    try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                        if (out == null) {
                            return "ERROR:Unable to open output stream";
                        }
                        int chunk = 64 * 1024;
                        int offset = 0;
                        while (offset < bytes.length) {
                            int len = Math.min(chunk, bytes.length - offset);
                            out.write(bytes, offset, len);
                            offset += len;
                            if (showProgress && bytes.length > 0) {
                                int pct = Math.min(95, (int) ((offset * 100L) / bytes.length));
                                VycBackgroundTaskService.startOrUpdate(
                                    MainActivity.this,
                                    "Downloading File...",
                                    "Saving " + safeName + " (" + pct + "%)",
                                    pct
                                );
                            }
                        }
                    }
                    values.clear();
                    values.put(MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update(uri, values, null, null);
                    return "OK:" + uri.toString() + "|Downloads/VycVersa/" + safeName;
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (dir == null) {
                        dir = getFilesDir();
                    }
                    if (!dir.exists()) {
                        dir.mkdirs();
                    }
                    File outFile = new File(dir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                    }
                    Uri fileUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        outFile
                    );
                    return "OK:" + fileUri.toString() + "|" + outFile.getAbsolutePath();
                }
            } catch (Exception e) {
                return "ERROR:" + (e.getMessage() != null ? e.getMessage() : "Save failed");
            } finally {
                if (showProgress) {
                    VycBackgroundTaskService.stop(MainActivity.this);
                }
            }
        }
    }
}
