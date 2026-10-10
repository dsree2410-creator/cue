// The app's one composition root. Screens import `services` rather than
// constructing implementations themselves, so swapping a mock for a real
// backend (Phase 4) or a simulated capability for real hardware touches
// this file only — every screen already only knows the contracts/ types.
import { SERVICE_MODE } from "@/lib/env.ts";
import {
  MockActivityService,
  MockAuthService,
  MockEmergencyContactRepository,
  MockPlacesRepository,
  MockProfileRepository,
  MockSettingsRepository,
  MockUpdateService,
  MockPlaceSearch,
  MockWalkingRouter,
} from "./mock/index.ts";
import {
  RealActivityService,
  RealAuthService,
  RealEmergencyContactRepository,
  RealPlacesRepository,
  RealProfileRepository,
  RealSettingsRepository,
  RealUpdateService,
  RealPlaceSearch,
  RealWalkingRouter,
} from "./real/index.ts";
import {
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

// Phase 4 (B1): SERVICE_MODE defaults to "real" and throws at import time
// if "mock" is ever requested outside a dev build (lib/env.ts) — a release
// build can never end up on the mock branch below. "mock" stays available
// for local development/testing without a Supabase project, same posture
// Phase 2 shipped with.
const backend =
  SERVICE_MODE === "mock"
    ? {
        auth: new MockAuthService(),
        profile: new MockProfileRepository(),
        settings: new MockSettingsRepository(),
        places: new MockPlacesRepository(),
        emergencyContact: new MockEmergencyContactRepository(),
        update: new MockUpdateService(),
        activity: new MockActivityService(),
        walkingRouter: new MockWalkingRouter(),
        placeSearch: new MockPlaceSearch(),
      }
    : {
        auth: new RealAuthService(),
        profile: new RealProfileRepository(),
        settings: new RealSettingsRepository(),
        places: new RealPlacesRepository(),
        emergencyContact: new RealEmergencyContactRepository(),
        update: new RealUpdateService(),
        activity: new RealActivityService(),
        walkingRouter: new RealWalkingRouter(),
        placeSearch: new RealPlaceSearch(),
      };

export const services = {
  ...backend,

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
  textReader: new SimulatedTextReader(),
  voiceInput: new SimulatedVoiceInput(),
  routeGuide: new SimulatedRouteGuide(),
} as const;

export type Services = typeof services;
