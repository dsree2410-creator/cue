// The app's one composition root. Screens import `services` rather than
// constructing implementations themselves; every screen only knows the
// contracts/ types.
//
// Final submission: real services only — the Supabase backend, Google
// routing and place search (through Edge Functions), and the phone's own
// GPS, camera, microphone and speech. There is no mock or simulated mode in
// the app; tests swap in in-memory fakes from src/test/fakes (jest.setup.ts).
import {
  RealActivityService,
  RealAuthService,
  RealEmergencyContactRepository,
  RealPlaceSearch,
  RealPlacesRepository,
  RealProfileRepository,
  RealSettingsRepository,
  RealUpdateService,
  RealWalkingRouter,
} from "./real/index.ts";
import { connectSavedLogin } from "./real/savedLogin.ts";
import { checkEmailDomain } from "@/lib/emailCheck.ts";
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
  // Supabase-backed account data.
  auth: new RealAuthService(),
  profile: new RealProfileRepository(),
  settings: new RealSettingsRepository(),
  places: new RealPlacesRepository(),
  emergencyContact: new RealEmergencyContactRepository(),
  update: new RealUpdateService(),
  activity: new RealActivityService(),
  // Google walking routes and place search, via Edge Functions holding the key.
  walkingRouter: new RealWalkingRouter(),
  placeSearch: new RealPlaceSearch(),
  // Sign-up: does the email's domain exist and accept mail? (public DNS lookup, domain only)
  emailCheck: { check: (email: string) => checkEmailDomain(email) },

  // The phone itself.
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
};

// Refreshed tokens are written back to the saved login, and a request that
// finds the client without a login loads the saved one (savedLogin.ts).
connectSavedLogin(services.sessionStorage);

export type Services = typeof services;
