import type {
  ActivityService,
  EmergencyContactInput,
  EmergencyContactRecord,
  EmergencyContactRepository,
  NewSavedPlaceInput,
  PlacesRepository,
  ProfileRecord,
  ProfileRepository,
  SavedPlaceRecord,
  SettingsRepository,
  UserSettingsRecord,
} from "@/services/contracts/backend.ts";
import { MAX_EMERGENCY_CONTACTS, MAX_SAVED_PLACES, withPriorities } from "@/services/contracts/backend.ts";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let placeIdCounter = 1;

// Seeded from the prototype's PLACES constant (Cue Prototype.dc.html).
const SEED_PLACES: SavedPlaceRecord[] = [
  { id: "home", label: "Home", icon: "house", addressText: "Jayanagar 4th Block", latitude: 12.9254, longitude: 77.5931, sortOrder: 0 },
  { id: "office", label: "Office", icon: "briefcase", addressText: "MG Road", latitude: 12.9757, longitude: 77.6069, sortOrder: 1 },
  { id: "metro", label: "Metro station", icon: "train-front", addressText: "Indiranagar", latitude: 12.9784, longitude: 77.6408, sortOrder: 2 },
  { id: "clinic", label: "Clinic", icon: "stethoscope", addressText: "Dr Rao's clinic", latitude: 12.9611, longitude: 77.6387, note: "Dr Rao · Wednesdays", sortOrder: 3 },
  { id: "coffee", label: "Third Wave", icon: "coffee", addressText: "100 Feet Road", latitude: 12.9698, longitude: 77.6412, sortOrder: 4 },
];

export class MockProfileRepository implements ProfileRepository {
  private profile: ProfileRecord = {
    id: "mock-user-1",
    fullName: "Asha Kumar",
    email: "asha.kumar@gmail.com",
    termsAcceptedAt: new Date("2026-01-01").toISOString(),
    lastActiveAt: new Date().toISOString(),
  };

  async getProfile(): Promise<ProfileRecord> {
    await delay(150);
    return { ...this.profile };
  }

  async updateFullName(fullName: string): Promise<ProfileRecord> {
    await delay(200);
    if (fullName.trim().length === 0 || fullName.length > 120) {
      throw new Error("Name must be between 1 and 120 characters.");
    }
    this.profile = { ...this.profile, fullName: fullName.trim() };
    return { ...this.profile };
  }
}

export class MockSettingsRepository implements SettingsRepository {
  private settings: UserSettingsRecord = { alertDetail: "normal", spatialTone: true, duckUnderTalkback: true };
  /** Test/dev hook so a screen test can exercise the rollback path
   * (Section 8: "settings change with a simulated save failure"). */
  __forceNextSaveToFail = false;

  async getSettings(): Promise<UserSettingsRecord> {
    await delay(150);
    return { ...this.settings };
  }

  async updateSettings(patch: Partial<UserSettingsRecord>): Promise<UserSettingsRecord> {
    await delay(200);
    if (this.__forceNextSaveToFail) {
      this.__forceNextSaveToFail = false;
      throw new Error("Could not save your settings. Try again.");
    }
    this.settings = { ...this.settings, ...patch };
    return { ...this.settings };
  }
}

export class MockPlacesRepository implements PlacesRepository {
  private places: SavedPlaceRecord[] = SEED_PLACES.map((p) => ({ ...p }));

  async listPlaces(): Promise<SavedPlaceRecord[]> {
    await delay(200);
    return [...this.places].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async addPlace(input: NewSavedPlaceInput): Promise<SavedPlaceRecord> {
    await delay(300);
    if (this.places.length >= MAX_SAVED_PLACES) {
      throw new Error(`A Cue account can have at most ${MAX_SAVED_PLACES} saved places.`);
    }
    const record: SavedPlaceRecord = { id: `place-${placeIdCounter++}`, sortOrder: this.places.length, ...input };
    this.places.push(record);
    return { ...record };
  }

  async deletePlace(id: string): Promise<void> {
    await delay(200);
    const before = this.places.length;
    this.places = this.places.filter((p) => p.id !== id);
    if (this.places.length === before) throw new Error("That place was not found.");
  }
}

export class MockEmergencyContactRepository implements EmergencyContactRepository {
  // Seeded from the prototype's "Priya · sister" reference (Settings row).
  private contacts: EmergencyContactRecord[] = [{ name: "Priya", relationship: "sister", phoneE164: "+919812345678", priority: 1 }];

  async listContacts(): Promise<EmergencyContactRecord[]> {
    await delay(150);
    return this.contacts.map((c) => ({ ...c }));
  }

  async saveContacts(contacts: EmergencyContactInput[]): Promise<EmergencyContactRecord[]> {
    await delay(200);
    if (contacts.length > MAX_EMERGENCY_CONTACTS) throw new Error(`At most ${MAX_EMERGENCY_CONTACTS} emergency contacts.`);
    this.contacts = withPriorities(contacts);
    return this.contacts.map((c) => ({ ...c }));
  }
}

export class MockActivityService implements ActivityService {
  calls: { versionCode: number; versionName: string; at: number }[] = [];

  async recordAppActivity(versionCode: number, versionName: string): Promise<void> {
    this.calls.push({ versionCode, versionName, at: Date.now() });
  }
}
