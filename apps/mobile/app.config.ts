import type { ConfigContext, ExpoConfig } from "expo/config";
import { withGradleProperties, type ConfigPlugin } from "expo/config-plugins";

// Single source of truth for version identity (M18). versionCode must always
// increase and is never reused (enforced by Phase 1's DB constraint/trigger
// on `releases.version_code`), so it is derived here from semver rather than
// hand-incremented, and read from exactly one place by both this config and
// the update-flow code (see src/lib/version.ts, which reads the same
// app.config values back out via expo-constants at runtime).
const MAJOR = 1;
const MINOR = 0;
const PATCH = 0;
export const APP_VERSION_NAME = `${MAJOR}.${MINOR}.${PATCH}`;
export const APP_VERSION_CODE = MAJOR * 10000 + MINOR * 100 + PATCH;

// D14: confirmed Android package name. Every release must be signed with the
// same keystore — see docs/decisions.md and docs/environment.md.
const ANDROID_PACKAGE = "com.cue.app";

// The first EAS dev builds with real on-device detection died with "Gradle
// build daemon disappeared unexpectedly" in the middle of the C++ compile of
// react-native-executorch, Skia and Reanimated: Gradle was compiling several
// of those libraries at once and the build worker ran out of memory. Running
// one task at a time makes the build slower but keeps memory flat.
const withSerialNativeBuild: ConfigPlugin = (cfg) =>
  withGradleProperties(cfg, (c) => {
    const settings: Record<string, string> = { "org.gradle.parallel": "false", "org.gradle.workers.max": "1" };
    c.modResults = c.modResults.filter((item) => item.type !== "property" || !(item.key in settings));
    for (const [key, value] of Object.entries(settings)) c.modResults.push({ type: "property", key, value });
    return c;
  });

export default ({ config }: ConfigContext): ExpoConfig =>
  withSerialNativeBuild({
  ...config,
  name: "Cue",
  slug: "cue",
  scheme: "cue",
  version: APP_VERSION_NAME,
  // M19: the design is portrait-only and light-only (navy is a surface
  // color, not a dark theme) — locked here rather than left to the OS.
  orientation: "portrait",
  userInterfaceStyle: "light",
  // The launcher icon is its own image: cue-mark.png fills its whole canvas,
  // so Android's adaptive-icon mask (it shows only the middle ~66%) cut off
  // the C and the sound waves. These place the full mark inside that safe
  // zone, on white, the colour the mark is drawn on.
  icon: "./assets/images/cue-icon.png",
  assetBundlePatterns: ["**/*"],
  // New Architecture is on by default starting this SDK version — no flag
  // needed (and none exists in this version's config type).
  android: {
    package: ANDROID_PACKAGE,
    versionCode: APP_VERSION_CODE,
    adaptiveIcon: {
      foregroundImage: "./assets/images/cue-icon-foreground.png",
      backgroundColor: "#FFFFFF",
    },
    // Manifest hygiene (Section 10): every permission Cue actually uses is
    // listed explicitly; blockedPermissions strips anything a dependency
    // adds that Cue doesn't need (e.g. Bluetooth/NFC that some Expo modules
    // request by default but M1 explicitly says Phase 2 does not use).
    permissions: [
      "android.permission.CAMERA",
      "android.permission.RECORD_AUDIO",
      "android.permission.ACCESS_FINE_LOCATION",
      "android.permission.ACCESS_COARSE_LOCATION",
      "android.permission.REQUEST_INSTALL_PACKAGES",
      "android.permission.INTERNET",
      "android.permission.ACCESS_NETWORK_STATE",
      // Guiding with Cue in the background (2026-11-23, modules/cue-background):
      // a "location" foreground service and its notification. No "all the
      // time" location permission: the service is started while Cue is on screen.
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_LOCATION",
      "android.permission.POST_NOTIFICATIONS",
    ],
    blockedPermissions: [
      "android.permission.BLUETOOTH",
      "android.permission.BLUETOOTH_ADMIN",
      "android.permission.BLUETOOTH_CONNECT",
      "android.permission.BLUETOOTH_SCAN",
      "android.permission.NFC",
      "android.permission.RECORD_VIDEO",
      "android.permission.VIBRATE",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      // Added by the glasses camera's USB library (modules/cue-usb-camera);
      // Cue never stores files outside its own cache.
      "android.permission.MANAGE_EXTERNAL_STORAGE",
    ],
  },
  plugins: [
    "expo-router",
    [
      // Phase C: real on-device obstacle detection on the Guiding screen.
      // Photos are analysed on the phone and deleted; nothing is uploaded.
      "expo-camera",
      {
        cameraPermission: "Cue uses the camera to spot obstacles in your path. Photos never leave your phone.",
        recordAudioAndroid: false,
      },
    ],
    [
      // PS10: "Read text" / "Stop" / "Repeat" voice commands. On-device
      // recognition only; the microphone is already asked for in setup.
      "expo-speech-recognition",
      {
        microphonePermission: "Cue listens for your voice commands, such as \"Read text\". Your voice is processed on your phone.",
        androidSpeechServicePackages: ["com.google.android.as", "com.google.android.googlequicksearchbox"],
      },
    ],
    "expo-font",
    "expo-secure-store",
    [
      "expo-location",
      {
        locationAlwaysAndWhenInUsePermission:
          "Cue uses your location to guide your route and to include it in an emergency call.",
      },
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/images/cue-mark.png",
        backgroundColor: "#0F1F3D",
      },
    ],
  ],
  extra: {
    router: {},
    // EAS project @d_sree2410/cue (created with `eas init`, which cannot
    // write into a dynamic config). Not a secret: it identifies the project
    // for builds and updates and ships inside every app anyway.
    eas: { projectId: "6dd0bd98-1f34-4fc4-b9e0-9830b7861da7" },
    // EXPO_PUBLIC_* vars are the only backend config ever compiled into the
    // app (Section 11) — client-safe by definition, and unused entirely
    // while mock services are selected.
  },
  experiments: {
    typedRoutes: true,
  },
});
