// The app has only real services (src/services/container.ts). Screen tests
// run against in-memory fakes of the Supabase-backed repositories instead
// (src/test/fakes — test-only, never part of the app), with their test
// hooks (__reset, __setLatencyMs, ...). Google routing and place search
// have no fakes: a test that needs them spies on services.walkingRouter /
// services.placeSearch and says exactly what they return.
jest.mock("@/services/container.ts", () => {
  const actual = jest.requireActual("@/services/container.ts");
  const fakes = jest.requireActual("@/test/fakes/index.ts");
  return {
    ...actual,
    services: {
      ...actual.services,
      auth: new fakes.MockAuthService(),
      profile: new fakes.MockProfileRepository(),
      settings: new fakes.MockSettingsRepository(),
      places: new fakes.MockPlacesRepository(),
      emergencyContact: new fakes.MockEmergencyContactRepository(),
      update: new fakes.MockUpdateService(),
      activity: new fakes.MockActivityService(),
      // No real DNS lookups in tests: every domain "accepts mail" unless a test says otherwise.
      emailCheck: { check: async () => ({ status: "ok" }) },
    },
  };
});

// jest-expo's preset already mocks most native Expo modules. Anything that
// still needs a manual mock lives in src/test/mocks/ and is wired up per
// test file, not globally, so each test is explicit about which native
// surface it depends on.
//
// AsyncStorage is the one exception: it has no native module under Jest at
// all (not even a jest-expo default), and it's a transitive import of
// src/services/container.ts — which every screen under src/app/ imports —
// so mocking it per-test-file would mean repeating this in nearly every
// screen test. jest.mock here is still scoped to this one module.
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// expo-location has no jest-expo default mock and no native module under
// Jest either; any screen reachable in a test that calls
// DevicePermissionsService/DeviceLocationProvider needs this. Defaults to
// "denied" (never silently "granted") so a test that cares about a granted
// state has to say so explicitly.
jest.mock("expo-location", () => ({
  PermissionStatus: { GRANTED: "granted", DENIED: "denied", UNDETERMINED: "undetermined" },
  getForegroundPermissionsAsync: jest.fn(async () => ({ status: "denied", canAskAgain: true })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: "denied", canAskAgain: true })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { latitude: 0, longitude: 0 } })),
  Accuracy: { BestForNavigation: 6 },
  // One accurate fix at once, so getCurrentPosition() resolves without waiting.
  watchPositionAsync: jest.fn(async (_opts: unknown, cb: (p: unknown) => void) => {
    cb({ coords: { latitude: 0, longitude: 0, accuracy: 5 } });
    return { remove: jest.fn() };
  }),
  watchHeadingAsync: jest.fn(async () => ({ remove: jest.fn() })),
  reverseGeocodeAsync: jest.fn(async () => []),
}));

// expo-intent-launcher has no native module under Jest's Android platform
// (jest-expo's auto-mocking covers common modules, not this one), and it's
// a transitive import of src/services/container.ts (every screen test
// touches it via DevicePackageInstaller) — only exercised for real in
// packageInstaller's own tests, which mock it more specifically.
jest.mock("expo-intent-launcher", () => ({
  ActivityAction: { MANAGE_UNKNOWN_APP_SOURCES: "android.settings.MANAGE_UNKNOWN_APP_SOURCES" },
  startActivityAsync: jest.fn(async () => ({ resultCode: 0 })),
}));

// react-native's own PermissionsAndroid has no native module under Jest's
// Android platform either. Unlike the mocks above this can't use
// jest.mock (that would replace the whole react-native module), so it's a
// default spy instead — permissions.test.tsx overrides these per test for
// its own scenarios, but any other screen that merely passes through
// permissions.tsx (e.g. after a successful signup) needs a default that
// doesn't throw.
import { PermissionsAndroid } from "react-native";
// Assigned, not spied: a test file's jest.restoreAllMocks() must not put
// back the real (missing) native module, now that Home reads permissions.
PermissionsAndroid.check = jest.fn().mockResolvedValue(false);
PermissionsAndroid.request = jest.fn().mockResolvedValue(PermissionsAndroid.RESULTS.DENIED);
