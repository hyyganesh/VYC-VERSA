# Changelog

All notable changes to **VycVersa** will be documented in this file.

## [v2.2.1] - 2026-12-06

### New Features
- Added Feedback & Support system at the bottom of Settings with categories (`General Feedback`, `Bug Report`, `Feature Request`, `UI/UX Suggestions`, `Other`), character-limited input, validation, loading/success/error states, and official support email `vycversa07@gmail.com`.
- Added secure server-side feedback email integration via Netlify Functions (`/.netlify/functions/feedback`) and local server `/api/feedback` keeping all email API credentials off client devices.
- Introduced Universal **VycVersa Mini Island** (in-app Liquid Glass floating pill with tap-to-expand, multi-activity switcher, real-time countdown, pause/resume/stop, completion status, and task deep-linking).
- Added persistent background timer functionality via Android `VycTimerForegroundService`, chronometer countdown notification with Pause/Resume/Stop actions, `AlarmManager` completion wakeups, reboot restoration (`VycBootReceiver`), and optional universal Floating Overlay Island (`SYSTEM_ALERT_WINDOW`) on supported Android devices.

### Improvements
- Upgraded the Vertical Mini Bar (`FloatingGlassToolbar`) with live centralized activity indicators, current/previous timer values, multi-activity switching, and preserved activity history across screen navigation.
- Unified timers (`CountdownTimerTool`, `PomodoroTool`), Mini Island, Vertical Mini Bar, and Android notifications under `activityManager` using wall-clock timestamp calculations instead of JS interval drift.
- Enhanced Android compatibility and battery efficiency using native chronometer countdown notifications and on-demand foreground service lifecycle.
- Updated package and release references consistently to `v2.2.1` (`versionCode 5`).

### Bug Fixes
- Fixed timer state synchronization discrepancies between tools, floating UI, and notifications.
- Improved activity restoration after screen navigation, app minimization, and background execution.
- Improved feedback validation and honest error reporting when network or server mail credentials are unavailable.

## [v2.2.0] - 2026-12-06
- Added real-time native Android notification channels for Timers, Conversions, Downloads, and foreground background task progress with deep-linking.
