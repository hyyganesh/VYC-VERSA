package com.vycversa.app;

import android.os.Bundle;
import android.support.v4.media.MediaBrowserCompat;
import android.support.v4.media.MediaDescriptionCompat;
import android.support.v4.media.session.MediaSessionCompat;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.media.MediaBrowserServiceCompat;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;

/**
 * MediaBrowserServiceCompat endpoint allowing vivo / iQOO OriginOS (com.vivo.musicwidgetmix)
 * to discover active VycVersa timers, stopwatch sessions, and tool shortcuts inside Origin Island.
 * Package: com.vycversa.app
 */
public class VycOriginIslandBrowserService extends MediaBrowserServiceCompat {

    private static final String ROOT_ID = "vycversa_origin_root";

    @Override
    public void onCreate() {
        super.onCreate();
        MediaSessionCompat.Token token = VycOriginIslandBridge.getOrCreateToken(this);
        if (token != null) {
            setSessionToken(token);
        }
    }

    @Nullable
    @Override
    public BrowserRoot onGetRoot(
        @NonNull String clientPackageName,
        int clientUid,
        @Nullable Bundle rootHints
    ) {
        if (VycOriginIslandBridge.VIVO_CARD_PACKAGE.equals(clientPackageName)
            || "com.android.systemui".equals(clientPackageName)
            || VycOriginIslandBridge.ORIGIN_PACKAGE.equals(clientPackageName)) {
            return new BrowserRoot(ROOT_ID, null);
        }
        return new BrowserRoot(ROOT_ID, null);
    }

    @Override
    public void onLoadChildren(
        @NonNull String parentId,
        @NonNull Result<List<MediaBrowserCompat.MediaItem>> result
    ) {
        if (ROOT_ID.equals(parentId)) {
            List<MediaDescriptionCompat> roots = new ArrayList<>();
            roots.add(
                new MediaDescriptionCompat.Builder()
                    .setMediaId("vyctool:countdown-timer")
                    .setTitle("Countdown Timer")
                    .setSubtitle("Open VycVersa Timer")
                    .build()
            );
            result.sendResult(
                VycOriginIslandBridge.singlePage(roots, "VycVersa Tools", "Open VycVersa")
            );
            return;
        }

        if (VycOriginIslandBridge.LIST_CURRENT.equals(parentId)) {
            List<JSONObject> active = VycTimerStorage.getActiveTimers(this);
            List<MediaDescriptionCompat> items = new ArrayList<>();
            long now = System.currentTimeMillis();

            for (JSONObject obj : active) {
                String id = obj.optString("id", "timer");
                String title = obj.optString("title", "VycVersa Timer");
                String type = obj.optString("type", "timer");
                String toolId = obj.optString("toolId", "countdown-timer");
                String status = obj.optString("status", "running");
                long startTs = obj.optLong("startTimestamp", now);
                long endTs = obj.optLong("endTimestamp", 0L);
                long rem = obj.optLong("remainingMs", 0L);

                long displayMs = "stopwatch".equals(type)
                    ? ("running".equals(status) ? Math.max(0L, now - startTs) : rem)
                    : ("running".equals(status) && endTs > 0 ? Math.max(0L, endTs - now) : rem);

                String subtitle = ("running".equals(status) ? "Running · " : "Paused · ")
                    + VycTimerStorage.formatRemaining(displayMs);

                items.add(
                    new MediaDescriptionCompat.Builder()
                        .setMediaId("vyctool:" + toolId + ":" + id)
                        .setTitle(title)
                        .setSubtitle(subtitle)
                        .build()
                );
            }

            result.sendResult(
                VycOriginIslandBridge.singlePage(items, "No active timers", "Start a timer in VycVersa")
            );
            return;
        }

        if (VycOriginIslandBridge.LIST_FAVORITE.equals(parentId)
            || VycOriginIslandBridge.LIST_LOCAL.equals(parentId)) {
            List<MediaDescriptionCompat> tools = new ArrayList<>();
            tools.add(
                new MediaDescriptionCompat.Builder()
                    .setMediaId("vyctool:countdown-timer")
                    .setTitle("Countdown Timer")
                    .setSubtitle("Live background & Origin Island timer")
                    .build()
            );
            tools.add(
                new MediaDescriptionCompat.Builder()
                    .setMediaId("vyctool:pomodoro-timer")
                    .setTitle("Pomodoro Focus")
                    .setSubtitle("25 min focus & break intervals")
                    .build()
            );
            tools.add(
                new MediaDescriptionCompat.Builder()
                    .setMediaId("vyctool:stopwatch")
                    .setTitle("Stopwatch")
                    .setSubtitle("Elapsed lap timing session")
                    .build()
            );
            tools.add(
                new MediaDescriptionCompat.Builder()
                    .setMediaId("vyctool:images-to-pdf")
                    .setTitle("Images to PDF")
                    .setSubtitle("Convert & track export progress")
                    .build()
            );
            result.sendResult(
                VycOriginIslandBridge.singlePage(tools, "No pinned tools", "Open VycVersa")
            );
            return;
        }

        result.sendResult(
            VycOriginIslandBridge.singlePage(
                new ArrayList<>(),
                "VycVersa Live Tools",
                "Tap to open VycVersa"
            )
        );
    }
}
