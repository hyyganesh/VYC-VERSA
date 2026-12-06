# Changelog

All notable changes to **VycVersa** will be documented in this file.

## [v2.2.3] - 2026-12-06

### Fixes & Improvements
- **Hierarchical Back Navigation & State Preservation**: Preserved mounted tool state underneath Settings/Profile overlays (`mountedTool` + independent scroll containers), preserved `Explore` category filter/browse state and scroll positions across Back steps (`exploreRouteKey`), kept `ProfileView` mounted underneath `VisualExperiencePanel`, added a Settings header Back button, and wired `NotificationCenterPanel` to hardware/gesture Back (`useSubBackHandler`).
- **Standardized Feedback Email Delivery**: Updated [feedback.mts](netlify/functions/feedback.mts) and [server.ts](server.ts) to subject `Vyc Versa – New User Feedback` and structured body fields (`App`, `Feedback`, `Date`, `App Version`, `Device`, `Operating System`), plus client/server duplicate submission prevention (`409`) and confirmed Resend delivery-ID checking.

## [v2.2.2] - 2026-12-06

### New Features
- **Vivo Origin Island Integration (`com.vycversa.app`)**: Added dedicated OriginOS (`com.vivo.musicwidgetmix`) integration via `VycOriginIslandBridge` and `VycOriginIslandBrowserService` (`com.vivo.musicwidgetmix.support.service`) without adding music playback or modifying the package ID.
- Supported VycVersa live tools on Vivo Origin Island & lock-screen card: **Countdown Timer**, **Pomodoro Focus**, **Stopwatch** (count-up laps & live elapsed tracking), and **Background Conversion / Download Progress** (`VycBackgroundTaskService`).
- Added `android.permission.POST_PROMOTED_NOTIFICATIONS` alongside Android 16+ Live Updates promotion and OriginOS `vivomusicmix.extra.lrc_change` live status line resends (`4_000ms`) with direct Pause/Resume/Stop controls.
- Auto-tucks the in-app Vertical Mini Bar (`FloatingGlassToolbar`) to the right edge automatically when a timer reaches completion (`00:00`), and displays a dedicated **Back (`←`)** header on Level-2 Category screens.

## [v2.2.1] - 2026-12-06

### New Features
- Added Feedback & Support system at the bottom of Settings with a top-right **Submit Feedback** action clear of bottom navigation bars, categories (`General Feedback`, `Bug Report`, `Feature Request`, `UI/UX Suggestions`, `Other`), character-limited input, validation, loading/success/error states, and official support email `vycversa07@gmail.com`.
- Added secure server-side feedback email integration via Netlify Functions (`/.netlify/functions/feedback`) and local server `/api/feedback` keeping all email API credentials off client devices.
- Introduced **External OS-Level VycVersa Mini Island & Live Updates**: renders strictly outside VycVersa (via Android 16+ Live Updates `setRequestPromotedOngoing(true)` when supported, persistent Android chronometer countdown notifications with Pause/Resume/Stop actions, lock-screen visibility, `AlarmManager` completion wakeups, reboot restoration, and optional external `SYSTEM_ALERT_WINDOW` floating capsule that auto-hides whenever VycVersa returns to foreground), plus OS capability detection (`getCapabilities`).

### Improvements
- Upgraded the Vertical Mini Bar (`FloatingGlassToolbar`) with live centralized activity indicators, current/previous timer values, multi-activity switching, and preserved activity history across screen navigation.
- Unified timers (`CountdownTimerTool`, `PomodoroTool`) and Android live services under `activityManager` using wall-clock timestamp calculations instead of JS interval drift.
- Fixed hierarchical navigation stack (`Home → Category → Tool`) so hardware/gesture/header Back unwinds step-by-step preserving category selection and scroll state instead of jumping unexpectedly.
- Updated package and release references consistently to `v2.2.1` (`versionCode 5`).

### Bug Fixes
- Fixed timer state synchronization discrepancies between tools, floating UI, and notifications.
- Improved activity restoration after screen navigation, app minimization, and background execution.
- Improved feedback validation and honest error reporting when network or server mail credentials are unavailable.

## [v2.2.0] - 2026-12-06
- Added real-time native Android notification channels for Timers, Conversions, Downloads, and foreground background task progress with deep-linking.
