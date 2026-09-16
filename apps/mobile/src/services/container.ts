// The app's one composition root. Screens import `services` rather than
// constructing implementations themselves, so swapping a mock for a real
// backend (Phase 4) or a simulated capability for real hardware touches
// this file only — every screen already only knows the contracts/ types.
import {
  MockActivityService,
  MockAuthService,
  MockEmergencyContactRepository,
  MockPlacesRepository,
  MockProfileRepository,
  MockSettingsRepository,
  MockUpdateService,
} from "./mock/index.ts";
import {
  SimulatedCurrencyRecognizer,
  SimulatedDetectionEngine,
  SimulatedGlassesDevice,
  SimulatedRouteGuide,
  SimulatedTextReader,
  SimulatedVoiceInput,
} from "./simulated/index.ts";
import {
  DeviceApkDownloader,
  DeviceAppLifecycle,
  DeviceConnectivity,
  DeviceDialer,
  DeviceKeepAwake,
  DeviceLocationProvider,
  DevicePackageInstaller,
  DevicePermissionsService,
  DeviceShareSheet,
  SecureSessionStorage,
} from "./device/index.ts";

export const services = {
  // Mock backend (Section 1 — never real Supabase/R2 calls in Phase 2).
  auth: new MockAuthService(),
  profile: new MockProfileRepository(),
  settings: new MockSettingsRepository(),
  places: new MockPlacesRepository(),
  emergencyContact: new MockEmergencyContactRepository(),
  update: new MockUpdateService(),
  activity: new MockActivityService(),

  // Real device capabilities.
  sessionStorage: new SecureSessionStorage(),
  permissions: new DevicePermissionsService(),
  appLifecycle: new DeviceAppLifecycle(),
  connectivity: new DeviceConnectivity(),
  apkDownloader: new DeviceApkDownloader(),
  packageInstaller: new DevicePackageInstaller(),
  dialer: new DeviceDialer(),
  shareSheet: new DeviceShareSheet(),
  locationProvider: new DeviceLocationProvider(),
  keepAwake: new DeviceKeepAwake(),

  // Simulated Cue hardware/AI (Section 1 — behind interfaces, never real).
  glasses: new SimulatedGlassesDevice(),
  detection: new SimulatedDetectionEngine(),
  currency: new SimulatedCurrencyRecognizer(),
  textReader: new SimulatedTextReader(),
  voiceInput: new SimulatedVoiceInput(),
  routeGuide: new SimulatedRouteGuide(),
} as const;

export type Services = typeof services;
