# Daily Tracker

A local-first **Progressive Web App (PWA) & Android app** (built with React, TypeScript, Vite, and Capacitor) for logging daily calories, protein, meal photos, steps, mood ratings, notes, and morning weigh-ins — styled with **Material 3 / Material You**.

All data lives on your device in **IndexedDB** by default, with optional client-side **Google Drive (`drive.appdata`)** sync and full JSON backup/restore (with or without photos).

---

## Download (Android APK)

Pre-built debug APKs are published to the **[Releases](https://github.com/B-r-e-d/Daily-Tracker/releases)** tab whenever a version tag (`v*`) is pushed.

- Latest release: `https://github.com/B-r-e-d/Daily-Tracker/releases/latest`

---

## What It Tracks & Features

### 1. Health Tab (Food & Steps)
- **Daily Calorie & Protein Summary** — tracks progress against active calorie (Cut / Bulk) and protein goals with a configurable tolerance percentage.
- **Meal Slots** — log meals under **Breakfast**, **Lunch**, **Dinner**, and **Extra** with calories, protein, optional notes/labels, and compressed meal photos (viewable in a swipeable lightbox).
- **Fast Logging** — quick-copy yesterday's meals for a slot, recent meal suggestions, edit existing entries, and undo accidental deletions.
- **Steps Tracking** — manual step logging plus **Android Health Connect** sync (silent auto-sync on open/resume and manual sync, with 30-day initial lookback and 7-day incremental lookbacks).

### 2. Day Tab (Mood, Notes & Weigh-In)
- **1–10 Daily Rating** with descriptive labels and quick food recap for the selected day.
- **Daily Notes** — autosaved journal/reflection notes per date.
- **Morning Weigh-In** — optional daily weight entry with `kg` / `lb` toggle (stored canonically in `kg`) and ±0.1 step buttons.

### 3. Stats Tab (Yearly Overview & Insights)
- **Unified Zoomable Heatmap** — switch between **All (Master Grid)**, **Calories**, **Protein**, and **Steps**. Master Grid month dots show Mood, Calories, Protein, and Steps at a glance.
- **Streaks & Hit Rate** across all metrics.
- **7-Day Rolling Trend**, **Weight Trend**, **Mood vs. Goals Correlation**, and **Meal-Slot Calorie Breakdown** charts.
- **History Search** — search past notes and meals and jump straight to the day detail sheet.

### 4. Settings Tab (Goals, Feedback, Theme & Backup)
- **Goals & Date-Range Splits** — set default calorie (Cut/Bulk), protein, and step targets, plus date-bounded splits (`calorieSplits`, `proteinSplits`, `stepSplits`) and a built-in **Calorie Calculator** sheet.
- **Haptics & Sound** — toggle native Capacitor haptics (with Web Vibration fallback; ON by default) and synthesized Web Audio sound effects (OFF by default) for taps, toggles, slider ticks, saves, deletes, and goal hits.
- **Appearance & Material You** — **System / Light / Dark / AMOLED** modes, dynamic Android 12+ wallpaper color matching (via the native `DynamicColorPlugin`), preset seed swatches, custom color picker, and image-based seed color extraction. Status bar colors and icon contrast automatically sync on Android.
- **Backup & Sync** — export/import full JSON backups (optionally including meal photos), or connect optional Google Drive `appDataFolder` sync.

---

## Tech Stack

- **UI & State:** React 18, TypeScript, Material 3 tokens (`@material/material-color-utilities`), `lucide-react`, Recharts
- **Build & PWA:** Vite 5, `vite-plugin-pwa`, `vite-plugin-singlefile`
- **Local Storage:** IndexedDB via `idb`
- **Android / Native:** Capacitor 7 (`@capacitor/android`, `@capacitor/app`, `@capacitor/haptics`, `@capacitor/status-bar`, `@capgo/capacitor-health`) + custom `DynamicColorPlugin.java` and Android 15 edge-to-edge window inset handling in `MainActivity.java`
- **Testing:** Vitest, Testing Library, `jsdom`, `fake-indexeddb`

---

## Local Development

### Prerequisites
- Node.js 20+
- (Optional for Android builds) Java 21 (Temurin) & Android Studio / Android SDK

### Commands

```bash
# Install dependencies
npm ci

# Start local dev server
npm run dev

# Typecheck
npm run typecheck

# Run tests
npm test

# Production web build (tsc -b && vite build)
npm run build

# Preview production build
npm run preview

# Build web bundle and sync Capacitor Android project
npm run cap:sync

# Open the Android project in Android Studio
npm run cap:android
```

---

## Optional: Google Drive Sync Setup

The app works completely offline without any configuration. To enable optional Google Drive `appDataFolder` sync:

1. Create a **Google OAuth 2.0 Web Client ID** in the [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. Copy `.env.example` to `.env` and set your client ID:
   ```env
   VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   ```
3. For GitHub Actions APK builds, add `VITE_GOOGLE_CLIENT_ID` under your repository's **Settings → Secrets and variables → Actions**.

Only the narrow `https://www.googleapis.com/auth/drive.appdata` scope is requested.

---

## Automated Android APK Builds & Releases

The GitHub Actions workflow in `.github/workflows/build-apk.yml`:
- Builds the web bundle, runs `npx cap sync android`, and compiles `app-debug.apk` on every push to `main` / `master`, manual `workflow_dispatch`, and `v*` tag push.
- Always uploads `Daily-Tracker-Android-APK` as a **GitHub Actions artifact**.
- When triggered by a version tag (`v*`), renames the APK to `Daily-Tracker-<tag>.apk` and publishes it to the **Releases** tab with auto-generated notes (tags containing `-`, such as `v1.2.0-beta.1`, are marked as pre-releases).

To publish a new version:

1. Bump the version in `package.json`, `package-lock.json`, and `android/app/build.gradle` (`versionCode` and `versionName`).
2. Commit, tag, and push:
   ```bash
   git tag -a v1.2.0 -m "Daily Tracker v1.2.0"
   git push origin main v1.2.0
   ```

---

## Project Structure

```text
daily-tracker/
├── .github/workflows/build-apk.yml   # CI APK build & GitHub Release publishing
├── android/                          # Capacitor Android project (MainActivity, DynamicColorPlugin)
├── public/                           # PWA manifest, icon, service worker
└── src/
    ├── components/                   # Shared UI (M3 primitives, DateSwitcher, ElasticScrollContainer)
    ├── domain/                       # Pure logic (types, goals, calculator, stats, dateUtils, qol)
    ├── features/
    │   ├── day/                      # 1–10 mood rating, notes, morning weigh-in
    │   ├── food/                     # Summary card, meal slots, photo lightbox, steps card
    │   ├── goals/                    # Calorie calculator sheet
    │   ├── onboarding/               # First-run setup wizard
    │   ├── settings/                 # Goals/splits, haptics & sound, appearance, backup & Drive sync
    │   └── stats/                    # Zoomable heatmap, streaks, trends, correlations, history search
    ├── native/                       # Health Connect, dynamic color, status bar, haptics/audio
    ├── storage/                      # IndexedDB adapter, sync/merge logic, Google Drive client
    └── theme/                        # Material 3 token generation & CSS
```
