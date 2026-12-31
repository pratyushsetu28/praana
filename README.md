![Project banner](docs/assets/banner.svg)

# Praana

A React Native app for a daily breathing and meditation practice. Built with
Expo SDK 54, React Native 0.81 and TypeScript.

The **Today** screen connects the 30-day plan to the next practice. Meditation
feedback appends to the day's journal. Plans, journals, history and preferences
are stored on the device. Camera feedback uses native Vision Camera / ML Kit;
the coach uses system text-to-speech, with a male Indian-English voice preference.

## Run locally

Requirements: Node.js 22+, npm, and a native development environment.
For iOS, use macOS with Xcode, an iOS simulator runtime and CocoaPods. For Android,
install Android Studio, the Android SDK and a supported emulator or USB device.
Use the JDK supported by your installed React Native/Expo toolchain.

```sh
git clone https://github.com/pratyushsetu28/praana.git
cd praana
npm ci
cp .env.example .env.local
npm run ios       # macOS: builds and launches the iOS app
# or
npm run android
```

**Guest mode works without filling in any environment variables.** Choose
“Continue without an account” to create a local plan and use the app.
The first native build downloads dependencies and takes longer than later builds.

This app requires a **native build**; Expo Go cannot load the camera frame
processor or native Google sign-in library. `npm start` starts Metro for an
already-built app. A physical iPhone is required for live camera/pose testing:
the iOS simulator has no live iPhone camera. Native camera features are not
available through the web script.

`npm ci` runs a small, idempotent patch for the published pose detector package:
it fixes its CocoaPod filename, obsolete React Native dependency and iOS error
path. The Expo plugins preserve those native build settings after prebuild.

## Optional Google sign-in and backend

Use your own Supabase project; this repository includes no deployed project keys.

1. Run [the profile migration](supabase/migrations/20261231000000_profiles.sql)
   in your project's SQL editor. It creates a profile trigger and policies that
   restrict each signed-in user to their own reminder preferences.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
   Use the publishable or legacy anon key, **never** a service-role key.
3. Enable the Google provider in Supabase using your own Google web OAuth client.
   Register the callback URL shown by Supabase with that Google client. In
   Supabase Auth URL Configuration, add `realtimeyoga://auth/callback` as an
   allowed redirect. Restart Metro after changing environment variables.
4. Google browser sign-in uses S256 PKCE on iOS and Android. Optionally set
   `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` for native Android Google sign-in, and
   register that Android app's package/signing fingerprints with Google.
5. To support account deletion, log into the Supabase CLI, link your project,
   then deploy `supabase functions deploy delete-account`. The function uses
   server-side credentials supplied by Supabase; do not put them in the app.

For cloud EAS builds, set the required public configuration in your EAS build
environment; ignored `.env.local` files are not uploaded.

Local reminders do not need an Expo account or push token. Remote push-token
registration additionally needs your own EAS project ID and platform credentials.
See [.env.example](.env.example) for the available public configuration fields.
`EXPO_PUBLIC_*` values are compiled into the mobile app and are not secret storage.

## Verify

```sh
npm run typecheck
npm test
npm run lint
npm run check:connections  # optional, requires your backend configuration
```

Tests cover plan generation/migration, local storage, meditation journal appends,
next-practice selection, male voice selection, mocked audio lifecycle and OAuth
callback handling. They do not replace live camera, audio, login and notification
testing on a physical device. The lint command currently reports warnings but no
errors. The account-deletion probe is read-only; it does not delete a user.

For a manual native regeneration:

```sh
npx expo prebuild --platform ios --no-install
cd ios
LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 pod install
cd ..
npm run ios:release
```

## Distribution and current limits

See [the TestFlight/App Store guide](store/IOS-RELEASE.md). Store upload requires
your own Apple Developer and Expo accounts, signing credentials, an eligible
Xcode/SDK and completed device testing. No TestFlight or App Store release has
been published from this repository.

The app references externally hosted meditation tracks. Availability, licensing
for redistribution and actual playback must be checked before distribution.
Audio recordings, downloaded models, provider credentials and local caches are
not part of this source release. No on-device LLM is used in the current app.

## Source layout

- `app/`: Expo Router screens and onboarding
- `components/`: plan card, camera integration and UI
- `models/`: rule-based posture feedback, coaching and audio management
- `utils/`: plans, local persistence, authentication and notifications
- `supabase/`: optional profile schema and account-deletion function
- `tests/`: regression tests with native modules mocked

This public repository starts with a sanitized snapshot of the current app;
older local development history is intentionally not included.

## Architecture at a glance

```mermaid
flowchart LR
  Plan["Today / 30-day plan"] --> Practice["Breathing + meditation"]
  Camera["Native camera / ML Kit"] --> Feedback["Rule-based posture feedback"]
  Feedback --> Voice["System TTS coach"]
  Practice --> Local["On-device journal + history"]
  OAuth["Optional Google OAuth"] --> Supabase["Supabase auth + profile"]
```

[Publication verification](VERIFICATION.md) · [GitHub profile](https://github.com/pratyushsetu28)

## Implementation walkthrough
### Daily practice data flow

Onboarding captures goals, concerns and commitment. `utils/planGenerator.ts` creates a 30-day plan that includes breathing practice and meditation. The Today screen uses `utils/planSummary.ts` and `components/TodayPlanCard.tsx` to explain the current day and next practice. Existing saved plans are migrated so meditation can be added without discarding progress.

Practice completion updates device-local history. At the end of meditation, the “anything to note” feedback is appended to that calendar day's journal entry through `utils/journalStorage.ts`; it does not open a second journal composer. `utils/journalDate.ts` centralizes local-date navigation so journal browsing can move in both directions consistently.

### Camera and coaching pipeline

```mermaid
sequenceDiagram
  participant UI as Practice screen
  participant Camera as Vision Camera frame processor
  participant ML as Native ML Kit detector
  participant Coach as StudentModel
  participant Voice as System TTS
  UI->>Camera: Camera permission / start session
  Camera->>ML: Video frames
  ML->>Coach: Pose landmarks
  Coach->>Coach: Rule-based posture checks / pacing
  Coach->>Voice: Coaching text
  UI->>Camera: Stop on pause / screen exit
```

ML Kit supplies body landmarks; the app applies geometric/rule-based coaching to those outputs. `models/StudentModel.ts` is not a trained neural model or an LLM: its `loadModel` interface does not download model weights. System TTS voices vary by device and installed voice packs. The male Indian-English preference is a selection policy, not a bundled custom Android voice transferred to iOS.

`models/AmbientMusic.ts` owns asynchronous audio lifecycle and cleanup. Regression tests cover its mocked state transitions, but do not establish that a referenced remote track is playable or licensed for App Store distribution.

### State, authentication and boundaries

| State | Location / behavior |
| --- | --- |
| Daily plan, practice history, journal and preferences | Device-local persistence; available in guest mode |
| Login session | Supabase auth when configured |
| Reminder profile | Optional Supabase `profiles` table, protected by per-user policies |
| Local reminders | Native notification scheduling |
| Live camera frames | Native pose-processing path; not a browser camera implementation |

`contexts/AuthContext.tsx`, `utils/googleAuth.ts`, `utils/webCrypto.ts` and `app/auth/callback.tsx` implement the auth lifecycle. Browser sign-in routes through Supabase's provider endpoint, then Google, and returns through the app callback. The initial Supabase URL is an OAuth broker step; it is not a replacement account form. Guest startup is tested without backend configuration. Local practice data should not be assumed to synchronize between devices merely because the user signs in.

### Verification evidence

The publication checks passed a clean dependency install, TypeScript, **17 regression tests**, lint with warnings/zero errors, and an iOS JavaScript export. These establish source/package correctness for the checked paths. Native camera tracking, real remote audio, Google sign-in, notification delivery and account deletion still need end-to-end checks using the operator's own backend and physical devices. Simulator UI testing cannot validate a live iPhone camera.

### References and technical background

- [ML Kit pose detection](https://developers.google.com/ml-kit/vision/pose-detection) — the actual third-party landmark SDK integration.
- Bazarevsky et al. (2020), [BlazePose: On-device Real-time Body Pose Tracking](https://arxiv.org/abs/2006.10204) — background on efficient pose tracking; this repository does not train or reproduce that model.
- [Expo development builds](https://docs.expo.dev/develop/development-builds/introduction/) — why native frame processors require a development build.
- [Supabase native mobile deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking) — callback configuration for the optional auth path.

[CI setup note](.github/CI-SETUP.md) explains how to activate the checked-in workflow example; GitHub Actions is not enabled by the example file alone.
