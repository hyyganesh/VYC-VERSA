package com.vycversa.app;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONObject;

public class VycOverlayIslandService extends Service {

    private WindowManager windowManager;
    private LinearLayout rootPill;
    private LinearLayout controlsRow;
    private TextView titleView;
    private TextView timeView;
    private TextView pauseResumeBtn;
    private WindowManager.LayoutParams params;
    private boolean expanded = false;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private final Runnable tickRunnable = new Runnable() {
        @Override
        public void run() {
            updateIslandView();
            handler.postDelayed(this, 1000L);
        }
    };

    public static boolean canDraw(Context context) {
        if (context == null) return false;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        return Settings.canDrawOverlays(context);
    }

    public static void sync(Context context) {
        if (context == null || !canDraw(context) || VycTimerStorage.isAppInForeground(context)) {
            stop(context);
            return;
        }
        JSONObject primary = VycTimerStorage.pickPrimaryActive(context);
        if (primary == null) {
            stop(context);
            return;
        }
        try {
            context.startService(new Intent(context, VycOverlayIslandService.class));
        } catch (Exception ignored) {
        }
    }

    public static void stop(Context context) {
        if (context == null) return;
        try {
            context.stopService(new Intent(context, VycOverlayIslandService.class));
        } catch (Exception ignored) {
        }
    }

    private int dp(int v) {
        return Math.round(
            TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())
        );
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (!canDraw(this) || VycTimerStorage.isAppInForeground(this)) {
            stopSelf();
            return;
        }
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (windowManager == null) {
            stopSelf();
            return;
        }

        rootPill = new LinearLayout(this);
        rootPill.setOrientation(LinearLayout.VERTICAL);
        rootPill.setPadding(dp(14), dp(8), dp(14), dp(8));

        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#EC090D16"));
        bg.setCornerRadius(dp(24));
        bg.setStroke(dp(1), Color.parseColor("#4DFFFFFF"));
        rootPill.setBackground(bg);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            rootPill.setElevation(dp(12));
        }

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        View statusDot = new View(this);
        GradientDrawable dotBg = new GradientDrawable();
        dotBg.setShape(GradientDrawable.OVAL);
        dotBg.setColor(Color.parseColor("#38BDF8"));
        statusDot.setBackground(dotBg);
        LinearLayout.LayoutParams dotParams = new LinearLayout.LayoutParams(dp(8), dp(8));
        dotParams.setMarginEnd(dp(8));
        topRow.addView(statusDot, dotParams);

        titleView = new TextView(this);
        titleView.setTextColor(Color.WHITE);
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        titleView.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        titleParams.setMarginEnd(dp(10));
        topRow.addView(titleView, titleParams);

        timeView = new TextView(this);
        timeView.setTextColor(Color.parseColor("#E0F2FE"));
        timeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        timeView.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        topRow.addView(timeView);

        rootPill.addView(topRow);

        controlsRow = new LinearLayout(this);
        controlsRow.setOrientation(LinearLayout.HORIZONTAL);
        controlsRow.setGravity(Gravity.CENTER);
        controlsRow.setPadding(0, dp(8), 0, dp(2));
        controlsRow.setVisibility(View.GONE);

        pauseResumeBtn = makePillButton("Pause");
        TextView stopBtn = makePillButton("Stop");
        TextView openBtn = makePillButton("Open");

        LinearLayout.LayoutParams btnParams = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        btnParams.setMarginEnd(dp(6));
        controlsRow.addView(pauseResumeBtn, btnParams);
        controlsRow.addView(stopBtn, btnParams);
        controlsRow.addView(openBtn);
        rootPill.addView(controlsRow);

        pauseResumeBtn.setOnClickListener(v -> {
            JSONObject primary = VycTimerStorage.pickPrimaryActive(this);
            if (primary == null) return;
            String id = primary.optString("id", "");
            boolean running = "running".equals(primary.optString("status"));
            Intent i = new Intent(this, VycTimerActionReceiver.class);
            i.setAction(running ? VycTimerActionReceiver.ACTION_PAUSE : VycTimerActionReceiver.ACTION_RESUME);
            i.putExtra("timerId", id);
            sendBroadcast(i);
        });

        stopBtn.setOnClickListener(v -> {
            JSONObject primary = VycTimerStorage.pickPrimaryActive(this);
            if (primary == null) return;
            Intent i = new Intent(this, VycTimerActionReceiver.class);
            i.setAction(VycTimerActionReceiver.ACTION_STOP);
            i.putExtra("timerId", primary.optString("id", ""));
            sendBroadcast(i);
        });

        openBtn.setOnClickListener(v -> {
            JSONObject primary = VycTimerStorage.pickPrimaryActive(this);
            String toolId = primary != null ? primary.optString("toolId", "countdown-timer") : "countdown-timer";
            Intent openIntent = new Intent(this, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            openIntent.putExtra("vycAction", "open_tool");
            openIntent.putExtra("toolId", toolId);
            startActivity(openIntent);
        });

        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;

        params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        params.y = dp(38);

        setupDragAndTap();
        windowManager.addView(rootPill, params);
        handler.post(tickRunnable);
    }

    private TextView makePillButton(String text) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextColor(Color.WHITE);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setPadding(dp(10), dp(4), dp(10), dp(4));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#26FFFFFF"));
        bg.setCornerRadius(dp(12));
        tv.setBackground(bg);
        return tv;
    }

    private void setupDragAndTap() {
        rootPill.setOnTouchListener(new View.OnTouchListener() {
            int initX, initY;
            float downX, downY;
            boolean moved;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        initX = params.x;
                        initY = params.y;
                        downX = event.getRawX();
                        downY = event.getRawY();
                        moved = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float dx = event.getRawX() - downX;
                        float dy = event.getRawY() - downY;
                        if (Math.abs(dx) > 10 || Math.abs(dy) > 10) moved = true;
                        params.x = initX + Math.round(dx);
                        params.y = Math.max(dp(16), initY + Math.round(dy));
                        if (windowManager != null) windowManager.updateViewLayout(rootPill, params);
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (!moved) {
                            expanded = !expanded;
                            controlsRow.setVisibility(expanded ? View.VISIBLE : View.GONE);
                        }
                        return true;
                }
                return false;
            }
        });
    }

    private void updateIslandView() {
        if (VycTimerStorage.isAppInForeground(this)) {
            stopSelf();
            return;
        }
        JSONObject primary = VycTimerStorage.pickPrimaryActive(this);
        if (primary == null) {
            stopSelf();
            return;
        }
        String title = primary.optString("title", "Timer");
        String status = primary.optString("status", "running");
        boolean running = "running".equals(status);
        long remainingMs = running
            ? Math.max(0L, primary.optLong("endTimestamp", 0L) - System.currentTimeMillis())
            : primary.optLong("remainingMs", 0L);

        titleView.setText(title);
        timeView.setText(VycTimerStorage.formatRemaining(remainingMs));
        pauseResumeBtn.setText(running ? "Pause" : "Resume");
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(tickRunnable);
        if (windowManager != null && rootPill != null) {
            try {
                windowManager.removeView(rootPill);
            } catch (Exception ignored) {
            }
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
