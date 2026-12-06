package com.vycversa.app;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.support.v4.media.MediaBrowserCompat;
import android.support.v4.media.MediaDescriptionCompat;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import androidx.core.content.ContextCompat;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/**
 * OriginOS (vivo / iQOO) Origin Island integration bridge for VycVersa tools.
 * Package: com.vycversa.app
 *
 * Uses com.vivo.musicwidgetmix metadata + MediaBrowserService protocol purely to
 * surface VycVersa live timers, stopwatch sessions, and conversion/download tasks
 * on the Origin Island status pill and lock-screen card—without audio playback.
 */
public final class VycOriginIslandBridge {

    public static final String ORIGIN_PACKAGE = "com.vycversa.app";
    public static final String VIVO_CARD_PACKAGE = "com.vivo.musicwidgetmix";
    public static final String SERVICE_ACTION = "com.vivo.musicwidgetmix.support.service";

    public static final String KEY_SUPPORT_EVENT = "vivomusicmix.media.metadata.support_event";
    private static final long EVENT_PLAY_CONTROL = 1L;
    private static final long EVENT_INFO = 1L << 1;
    private static final long EVENT_IMAGE = 1L << 2;
    private static final long EVENT_LIVE_LINES = 1L << 3;
    private static final long EVENT_SEEK_POSITION = 1L << 4;
    private static final long EVENT_FAVORITE = 1L << 6;
    private static final long EVENT_LIST_CURRENT = 1L << 8;
    private static final long EVENT_LIST_FAVORITE = 1L << 9;
    private static final long EVENT_LIST_LOCAL = 1L << 10;

    public static final long SUPPORTED_EVENTS =
        EVENT_PLAY_CONTROL
            | EVENT_INFO
            | EVENT_IMAGE
            | EVENT_LIVE_LINES
            | EVENT_SEEK_POSITION
            | EVENT_FAVORITE
            | EVENT_LIST_CURRENT
            | EVENT_LIST_FAVORITE
            | EVENT_LIST_LOCAL;

    // Exact vendor keys required by com.vivo.musicwidgetmix
    public static final String EXTRA_KEY_ACTION = "vivomusicmix.meida.extra.key.action";
    public static final String ACTION_LRC_CHANGE = "vivomusicmix.extra.lrc_change";
    public static final String EXTRA_KEY_LYRIC = "vivomusicmix.extra.key.lyric";
    public static final String EXTRA_KEY_MEDIA_ID = "vivomusicmix.extra.key.meidia_id";

    public static final String LIST_CURRENT = "vivomusicmix_current_list";
    public static final String LIST_FAVORITE = "vivomusicmix_favorite_list";
    public static final String LIST_LOCAL = "vivomusicmix_local_list";
    public static final String KEY_PAGE = "vivomusicmix_key_media_page";
    private static final String KEY_HAS_MORE = "vivomusicmix_key_has_more";
    public static final String EMPTY_LIST_MEDIA_ID = "vivomusicmix:empty";

    public static final long RESEND_INTERVAL_MS = 4_000L;

    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());
    private static MediaSessionCompat sSession;
    private static Bitmap sIconBitmap;
    private static String sActiveTimerId;
    private static String sActiveToolId;
    private static String sLastMediaId = "";
    private static String sLastLrc = "";
    private static boolean sRunningResend = false;

    private static final Runnable RESEND_RUNNABLE = new Runnable() {
        @Override
        public void run() {
            synchronized (VycOriginIslandBridge.class) {
                if (!sRunningResend || sSession == null || !sSession.isActive()) {
                    return;
                }
                if (!sLastMediaId.isEmpty() && !sLastLrc.isEmpty()) {
                    sSession.setExtras(buildLiveLineExtras(sLastMediaId, sLastLrc));
                }
                MAIN_HANDLER.postDelayed(this, RESEND_INTERVAL_MS);
            }
        }
    };

    private VycOriginIslandBridge() {}

    public static boolean isSupportedDevice() {
        String manufacturer = Build.MANUFACTURER != null ? Build.MANUFACTURER : "";
        String brand = Build.BRAND != null ? Build.BRAND : "";
        String combined = (manufacturer + " " + brand).toLowerCase(Locale.US);
        return combined.contains("vivo") || combined.contains("iqoo");
    }

    public static synchronized MediaSessionCompat.Token getOrCreateToken(Context context) {
        if (sSession == null && context != null) {
            ensureSession(context.getApplicationContext());
        }
        return sSession != null ? sSession.getSessionToken() : null;
    }

    private static void ensureSession(final Context appContext) {
        if (sSession != null) return;
        sSession = new MediaSessionCompat(appContext, ORIGIN_PACKAGE + ".ORIGIN_ISLAND_SESSION");
        sSession.setFlags(
            MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS
                | MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS
        );
        sSession.setCallback(new MediaSessionCompat.Callback() {
            @Override
            public void onPause() {
                if (sActiveTimerId != null && !sActiveTimerId.isEmpty()) {
                    dispatchTimerAction(appContext, VycTimerActionReceiver.ACTION_PAUSE, sActiveTimerId);
                }
            }

            @Override
            public void onPlay() {
                if (sActiveTimerId != null && !sActiveTimerId.isEmpty()) {
                    dispatchTimerAction(appContext, VycTimerActionReceiver.ACTION_RESUME, sActiveTimerId);
                }
            }

            @Override
            public void onStop() {
                if (sActiveTimerId != null && !sActiveTimerId.isEmpty()) {
                    dispatchTimerAction(appContext, VycTimerActionReceiver.ACTION_STOP, sActiveTimerId);
                } else {
                    clearSession();
                }
            }

            @Override
            public void onPlayFromMediaId(String mediaId, Bundle extras) {
                if (mediaId == null || EMPTY_LIST_MEDIA_ID.equals(mediaId)) return;
                String toolId = extractToolId(mediaId);
                Intent open = new Intent(appContext, MainActivity.class);
                open.setFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK
                        | Intent.FLAG_ACTIVITY_CLEAR_TOP
                        | Intent.FLAG_ACTIVITY_SINGLE_TOP
                );
                open.putExtra("vycAction", "open_tool");
                open.putExtra("toolId", toolId);
                try {
                    appContext.startActivity(open);
                } catch (Exception ignored) {
                }
            }
        });
    }

    private static void dispatchTimerAction(Context context, String action, String timerId) {
        Intent i = new Intent(context, VycTimerActionReceiver.class);
        i.setAction(action);
        i.putExtra("timerId", timerId);
        context.sendBroadcast(i);
    }

    private static String extractToolId(String mediaId) {
        if (mediaId.startsWith("vyctool:")) {
            String[] parts = mediaId.split(":");
            if (parts.length >= 2 && !parts[1].isEmpty()) {
                return parts[1];
            }
        }
        if (mediaId.startsWith("tool:")) {
            return mediaId.substring("tool:".length());
        }
        return sActiveToolId != null && !sActiveToolId.isEmpty() ? sActiveToolId : "countdown-timer";
    }

    public static synchronized void syncTimer(Context context, JSONObject primary) {
        if (context == null || !isSupportedDevice()) return;
        if (primary == null) {
            clearSession();
            return;
        }

        Context appCtx = context.getApplicationContext();
        ensureSession(appCtx);

        String id = primary.optString("id", "timer");
        String title = primary.optString("title", "VycVersa Timer");
        String type = primary.optString("type", "timer");
        String toolId = primary.optString("toolId", "countdown-timer");
        String status = primary.optString("status", "running");
        long startTs = primary.optLong("startTimestamp", System.currentTimeMillis());
        long endTs = primary.optLong("endTimestamp", 0L);
        long durationMs = Math.max(0L, primary.optLong("durationMs", 0L));
        long storedRem = Math.max(0L, primary.optLong("remainingMs", 0L));
        boolean isStopwatch = "stopwatch".equals(type);
        boolean running = "running".equals(status);
        long now = System.currentTimeMillis();

        long elapsedMs;
        long remainingMs;
        long effectiveDurationMs;

        if (isStopwatch) {
            elapsedMs = running ? Math.max(0L, now - startTs) : storedRem;
            remainingMs = elapsedMs;
            effectiveDurationMs = Math.max(elapsedMs + 60_000L, 60_000L);
        } else {
            remainingMs = running && endTs > 0 ? Math.max(0L, endTs - now) : storedRem;
            effectiveDurationMs = Math.max(durationMs, Math.max(1000L, remainingMs));
            elapsedMs = Math.max(0L, effectiveDurationMs - remainingMs);
        }

        sActiveTimerId = id;
        sActiveToolId = toolId;

        String mediaId = "vyctool:" + toolId + ":" + id + ":" + startTs;
        String liveText = isStopwatch
            ? (running ? "Elapsed " + VycTimerStorage.formatRemaining(elapsedMs) : "Paused · " + VycTimerStorage.formatRemaining(elapsedMs))
            : (running ? VycTimerStorage.formatRemaining(remainingMs) + " remaining" : "Paused · " + VycTimerStorage.formatRemaining(remainingMs));

        MediaMetadataCompat.Builder metaBuilder = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_MEDIA_ID, mediaId)
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, liveText)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "VycVersa · " + ORIGIN_PACKAGE)
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, effectiveDurationMs)
            .putLong(KEY_SUPPORT_EVENT, SUPPORTED_EVENTS);

        Bitmap art = getBrandBitmap(appCtx);
        if (art != null) {
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art);
        }

        sSession.setMetadata(metaBuilder.build());

        long actions =
            PlaybackStateCompat.ACTION_PLAY
                | PlaybackStateCompat.ACTION_PAUSE
                | PlaybackStateCompat.ACTION_PLAY_PAUSE
                | PlaybackStateCompat.ACTION_STOP
                | PlaybackStateCompat.ACTION_PLAY_FROM_MEDIA_ID;

        PlaybackStateCompat state = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(
                running ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED,
                elapsedMs,
                running ? 1.0f : 0.0f
            )
            .build();
        sSession.setPlaybackState(state);

        String lrc = isStopwatch
            ? buildStopwatchLrc(title, elapsedMs, running)
            : buildCountdownLrc(title, remainingMs, elapsedMs, running);

        sLastMediaId = mediaId;
        sLastLrc = lrc;
        sSession.setActive(true);
        sSession.setExtras(buildLiveLineExtras(mediaId, lrc));

        MAIN_HANDLER.removeCallbacks(RESEND_RUNNABLE);
        sRunningResend = running;
        if (running) {
            MAIN_HANDLER.postDelayed(RESEND_RUNNABLE, RESEND_INTERVAL_MS);
        }
    }

    public static synchronized void syncBackgroundTask(
        Context context,
        String title,
        String message,
        int progress
    ) {
        if (context == null || !isSupportedDevice()) return;
        // Do not override an active timer session with a transient progress bar
        if (VycTimerStorage.pickPrimaryActive(context) != null) return;

        Context appCtx = context.getApplicationContext();
        ensureSession(appCtx);
        sActiveTimerId = null;
        sActiveToolId = "images-to-pdf";

        String safeTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "VycVersa Task";
        String safeMsg = (message != null && !message.trim().isEmpty()) ? message.trim() : "Working in background...";
        String mediaId = "vyctask:" + Integer.toHexString(safeTitle.hashCode());
        long duration = 100_000L;
        long pos = progress >= 0 && progress <= 100 ? progress * 1000L : 25_000L;

        MediaMetadataCompat.Builder metaBuilder = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_MEDIA_ID, mediaId)
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, safeTitle)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, safeMsg)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "VycVersa Background")
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, duration)
            .putLong(KEY_SUPPORT_EVENT, SUPPORTED_EVENTS);

        Bitmap art = getBrandBitmap(appCtx);
        if (art != null) {
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art);
        }
        sSession.setMetadata(metaBuilder.build());

        sSession.setPlaybackState(
            new PlaybackStateCompat.Builder()
                .setActions(PlaybackStateCompat.ACTION_STOP | PlaybackStateCompat.ACTION_PLAY_FROM_MEDIA_ID)
                .setState(PlaybackStateCompat.STATE_PLAYING, pos, 0.0f)
                .build()
        );

        String pctLabel = progress >= 0 && progress <= 100 ? (progress + "% · ") : "";
        String lrc = "[00:00.00]" + pctLabel + safeMsg;
        sLastMediaId = mediaId;
        sLastLrc = lrc;
        sSession.setActive(true);
        sSession.setExtras(buildLiveLineExtras(mediaId, lrc));
        sRunningResend = false;
        MAIN_HANDLER.removeCallbacks(RESEND_RUNNABLE);
    }

    public static synchronized void clearBackgroundTaskIfNoTimer(Context context) {
        if (context != null && VycTimerStorage.pickPrimaryActive(context) != null) {
            return;
        }
        clearSession();
    }

    public static synchronized void clearSession() {
        sRunningResend = false;
        sActiveTimerId = null;
        sLastMediaId = "";
        sLastLrc = "";
        MAIN_HANDLER.removeCallbacks(RESEND_RUNNABLE);
        if (sSession != null) {
            try {
                sSession.setPlaybackState(
                    new PlaybackStateCompat.Builder()
                        .setState(PlaybackStateCompat.STATE_STOPPED, 0L, 0.0f)
                        .build()
                );
                sSession.setActive(false);
                sSession.release();
            } catch (Exception ignored) {
            }
            sSession = null;
        }
    }

    public static Bundle buildLiveLineExtras(String mediaId, String lrc) {
        Bundle b = new Bundle();
        b.putString(EXTRA_KEY_ACTION, ACTION_LRC_CHANGE);
        b.putString(EXTRA_KEY_LYRIC, lrc);
        b.putString(EXTRA_KEY_MEDIA_ID, mediaId);
        return b;
    }

    private static String buildCountdownLrc(String title, long remainingMs, long elapsedMs, boolean running) {
        if (!running) {
            return formatLrcTag(elapsedMs) + "Paused · " + VycTimerStorage.formatRemaining(remainingMs) + " left";
        }
        StringBuilder sb = new StringBuilder();
        long startSec = Math.max(0L, elapsedMs / 1000L);
        long remSec = Math.max(0L, (remainingMs + 999L) / 1000L);
        long steps = Math.min(45L, remSec + 1L);
        for (long i = 0; i < steps; i++) {
            long atMs = (startSec + i) * 1000L;
            long leftMs = Math.max(0L, (remSec - i) * 1000L);
            if (i > 0) sb.append('\n');
            sb.append(formatLrcTag(atMs))
                .append(title)
                .append(" · ")
                .append(VycTimerStorage.formatRemaining(leftMs));
        }
        return sb.toString();
    }

    private static String buildStopwatchLrc(String title, long elapsedMs, boolean running) {
        if (!running) {
            return formatLrcTag(elapsedMs) + "Paused · " + VycTimerStorage.formatRemaining(elapsedMs);
        }
        StringBuilder sb = new StringBuilder();
        long startSec = Math.max(0L, elapsedMs / 1000L);
        for (long i = 0; i < 45L; i++) {
            long atMs = (startSec + i) * 1000L;
            if (i > 0) sb.append('\n');
            sb.append(formatLrcTag(atMs))
                .append(title)
                .append(" · ")
                .append(VycTimerStorage.formatRemaining(atMs));
        }
        return sb.toString();
    }

    private static String formatLrcTag(long timeMs) {
        long totalCs = Math.max(0L, timeMs) / 10L;
        long minutes = totalCs / 6000L;
        long seconds = (totalCs / 100L) % 60L;
        long centis = totalCs % 100L;
        return String.format(Locale.US, "[%02d:%02d.%02d]", minutes, seconds, centis);
    }

    public static List<MediaBrowserCompat.MediaItem> singlePage(
        List<MediaDescriptionCompat> items,
        String emptyTitle,
        String emptySubtitle
    ) {
        List<MediaDescriptionCompat> list = items;
        if (list == null || list.isEmpty()) {
            list = Collections.singletonList(
                new MediaDescriptionCompat.Builder()
                    .setMediaId(EMPTY_LIST_MEDIA_ID)
                    .setTitle(emptyTitle)
                    .setSubtitle(emptySubtitle)
                    .build()
            );
        }

        List<MediaBrowserCompat.MediaItem> out = new ArrayList<>(list.size());
        for (int i = 0; i < list.size(); i++) {
            MediaDescriptionCompat desc = list.get(i);
            MediaDescriptionCompat.Builder entry = new MediaDescriptionCompat.Builder()
                .setMediaId(desc.getMediaId())
                .setTitle(desc.getTitle())
                .setSubtitle(desc.getSubtitle() != null ? desc.getSubtitle() : "")
                .setDescription(desc.getDescription())
                .setIconUri(desc.getIconUri());

            if (i == list.size() - 1) {
                Bundle extras = new Bundle();
                extras.putBoolean(KEY_HAS_MORE, false);
                extras.putInt(KEY_PAGE, 1);
                entry.setExtras(extras);
            }

            out.add(new MediaBrowserCompat.MediaItem(entry.build(), MediaBrowserCompat.MediaItem.FLAG_PLAYABLE));
        }
        return out;
    }

    private static Bitmap getBrandBitmap(Context context) {
        if (sIconBitmap != null && !sIconBitmap.isRecycled()) {
            return sIconBitmap;
        }
        try {
            int size = 256;
            Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bmp);
            Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG);
            bg.setColor(Color.parseColor("#0B0D12"));
            canvas.drawRoundRect(new RectF(0, 0, size, size), 56f, 56f, bg);

            Drawable icon = ContextCompat.getDrawable(context, R.drawable.ic_vyc_notification);
            if (icon != null) {
                icon.setTint(Color.WHITE);
                int pad = 56;
                icon.setBounds(pad, pad, size - pad, size - pad);
                icon.draw(canvas);
            }
            sIconBitmap = bmp;
            return bmp;
        } catch (Exception e) {
            return null;
        }
    }
}
