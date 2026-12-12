package com.vycversa.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.widget.RemoteViews;
import java.io.File;
import org.json.JSONObject;

public final class VycWidgetHelper {

    private VycWidgetHelper() {}

    public static int refreshAllWidgets(Context context) {
        if (context == null) return 0;
        int total = 0;
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            int[] timerIds = mgr.getAppWidgetIds(new ComponentName(context, VycTimerWidgetProvider.class));
            if (timerIds != null && timerIds.length > 0) {
                VycTimerWidgetProvider.updateWidgets(context, mgr, timerIds);
                total += timerIds.length;
            }
            int[] prodIds = mgr.getAppWidgetIds(new ComponentName(context, VycProductivityWidgetProvider.class));
            if (prodIds != null && prodIds.length > 0) {
                VycProductivityWidgetProvider.updateWidgets(context, mgr, prodIds);
                total += prodIds.length;
            }
            int[] notesIds = mgr.getAppWidgetIds(new ComponentName(context, VycNotesCalendarWidgetProvider.class));
            if (notesIds != null && notesIds.length > 0) {
                VycNotesCalendarWidgetProvider.updateWidgets(context, mgr, notesIds);
                total += notesIds.length;
            }
            int[] quickIds = mgr.getAppWidgetIds(new ComponentName(context, VycQuickToolsWidgetProvider.class));
            if (quickIds != null && quickIds.length > 0) {
                VycQuickToolsWidgetProvider.updateWidgets(context, mgr, quickIds);
                total += quickIds.length;
            }
        } catch (Throwable ignored) {
            // Safe no-op when launcher/AppWidgetManager unavailable
        }
        return total;
    }

    public static PendingIntent createToolLaunchIntent(Context context, String toolId, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra("vyc_action", "open_tool");
        intent.putExtra("vyc_tool_id", toolId);
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    public static void bindTimerWidgetViews(Context context, RemoteViews views) {
        JSONObject primary = VycTimerStorage.pickPrimaryActive(context);
        if (primary == null) {
            views.setTextViewText(R.id.widget_timer_title, "Vyc Timer Ready");
            views.setTextViewText(R.id.widget_timer_time, "00:00");
            views.setTextViewText(R.id.widget_timer_status, "Tap to start countdown or focus");
            views.setOnClickPendingIntent(R.id.widget_timer_root, createToolLaunchIntent(context, "countdown-timer", 5101));
            return;
        }

        String title = primary.optString("title", "Active Timer");
        String toolId = primary.optString("toolId", "countdown-timer");
        String status = primary.optString("status", "idle");
        long remMs = primary.optLong("remainingMs", 0L);
        if ("running".equals(status)) {
            long endTs = primary.optLong("endTimestamp", 0L);
            remMs = Math.max(0L, endTs - System.currentTimeMillis());
        }

        views.setTextViewText(R.id.widget_timer_title, title);
        views.setTextViewText(R.id.widget_timer_time, VycTimerStorage.formatRemaining(remMs));
        views.setTextViewText(R.id.widget_timer_status, "running".equals(status) ? "Running · Tap to manage" : "Paused · Tap to resume");
        views.setOnClickPendingIntent(R.id.widget_timer_root, createToolLaunchIntent(context, toolId, 5102));
    }

    public static void bindProductivityWidgetViews(Context context, RemoteViews views) {
        int pendingTasks = 0;
        int upcomingEvents = 0;
        String nextTask = "No pending tasks";

        File dbFile = context.getDatabasePath("vyc_versa.db");
        if (dbFile.exists()) {
            SQLiteDatabase db = null;
            try {
                db = SQLiteDatabase.openDatabase(dbFile.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                try (Cursor c = db.rawQuery("SELECT title FROM tasks WHERE deleted_at IS NULL AND status != 'done' ORDER BY created_at DESC;", null)) {
                    pendingTasks = c.getCount();
                    if (c.moveToFirst()) {
                        nextTask = c.getString(0);
                    }
                }
                try (Cursor c2 = db.rawQuery("SELECT COUNT(*) FROM events WHERE deleted_at IS NULL;", null)) {
                    if (c2.moveToFirst()) {
                        upcomingEvents = c2.getInt(0);
                    }
                }
            } catch (Throwable ignored) {
                // Keep safe defaults
            } finally {
                if (db != null) {
                    try {
                        db.close();
                    } catch (Throwable ignored) {
                    }
                }
            }
        }

        views.setTextViewText(R.id.widget_prod_summary, pendingTasks + " tasks · " + upcomingEvents + " events");
        views.setTextViewText(R.id.widget_prod_next, nextTask);
        views.setOnClickPendingIntent(R.id.widget_btn_tasks, createToolLaunchIntent(context, "todo-list", 5201));
        views.setOnClickPendingIntent(R.id.widget_btn_notes, createToolLaunchIntent(context, "notes", 5202));
        views.setOnClickPendingIntent(R.id.widget_btn_ai, createToolLaunchIntent(context, "vyc-ai-assistant", 5203));
    }

    public static void bindNotesCalendarWidgetViews(Context context, RemoteViews views) {
        String latestNote = "Tap Notes to capture a quick thought";
        String nextEvent = "No upcoming events";
        int noteCount = 0;

        File dbFile = context.getDatabasePath("vyc_versa.db");
        if (dbFile.exists()) {
            SQLiteDatabase db = null;
            try {
                db = SQLiteDatabase.openDatabase(dbFile.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                try (Cursor cn = db.rawQuery("SELECT title FROM notes WHERE deleted_at IS NULL ORDER BY updated_at DESC;", null)) {
                    noteCount = cn.getCount();
                    if (cn.moveToFirst()) {
                        latestNote = cn.getString(0);
                    }
                }
                try (Cursor ce = db.rawQuery("SELECT title, start_at FROM events WHERE deleted_at IS NULL ORDER BY start_at ASC LIMIT 1;", null)) {
                    if (ce.moveToFirst()) {
                        nextEvent = "Next: " + ce.getString(0);
                    }
                }
            } catch (Throwable ignored) {
                // Safe defaults
            } finally {
                if (db != null) {
                    try {
                        db.close();
                    } catch (Throwable ignored) {
                    }
                }
            }
        }

        views.setTextViewText(R.id.widget_notes_header, "Notes (" + noteCount + ") & Schedule");
        views.setTextViewText(R.id.widget_notes_latest, latestNote);
        views.setTextViewText(R.id.widget_events_next, nextEvent);
        views.setOnClickPendingIntent(R.id.widget_btn_open_notes, createToolLaunchIntent(context, "notes", 5301));
        views.setOnClickPendingIntent(R.id.widget_btn_open_calendar, createToolLaunchIntent(context, "calendar-planner", 5302));
        views.setOnClickPendingIntent(R.id.widget_btn_open_focus, createToolLaunchIntent(context, "pomodoro-timer", 5303));
    }

    public static void bindQuickToolsWidgetViews(Context context, RemoteViews views) {
        views.setOnClickPendingIntent(R.id.widget_qt_ai, createToolLaunchIntent(context, "vyc-ai-assistant", 5401));
        views.setOnClickPendingIntent(R.id.widget_qt_files, createToolLaunchIntent(context, "phone-file-manager", 5402));
        views.setOnClickPendingIntent(R.id.widget_qt_docs, createToolLaunchIntent(context, "document-center", 5403));
        views.setOnClickPendingIntent(R.id.widget_qt_qr, createToolLaunchIntent(context, "qr-generator", 5404));
    }
}
