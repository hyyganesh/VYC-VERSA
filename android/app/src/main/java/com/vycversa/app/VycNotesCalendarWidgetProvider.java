package com.vycversa.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

public class VycNotesCalendarWidgetProvider extends AppWidgetProvider {

    public static void updateWidgets(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_notes_calendar);
            VycWidgetHelper.bindNotesCalendarWidgetViews(context, views);
            mgr.updateAppWidget(widgetId, views);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }
}
