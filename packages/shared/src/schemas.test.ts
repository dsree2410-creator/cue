import { describe, expect, it } from "vitest";
import {
  adminForgotPasswordInputSchema,
  adminInviteInputSchema,
  adminResetPasswordInputSchema,
  adminSignInInputSchema,
  emergencyContactInputSchema,
  emergencyContactsInputSchema,
  passwordSchema,
  releaseCreateInputSchema,
  savedPlaceInputSchema,
  signUpInputSchema,
} from "./schemas.ts";

describe("passwordSchema", () => {
  it("accepts 8+ chars with a number", () => {
    expect(passwordSchema.safeParse("Password1").success).toBe(true);
  });
  it("rejects passwords shorter than 8 characters", () => {
    expect(passwordSchema.safeParse("Pass1").success).toBe(false);
  });
  it("rejects passwords with no digit", () => {
    expect(passwordSchema.safeParse("passwordonly").success).toBe(false);
  });
});

describe("signUpInputSchema", () => {
  it("accepts a valid signup", () => {
    const result = signUpInputSchema.safeParse({
      fullName: "  Alice  ",
      email: "Alice@Example.com",
      password: "Password1",
      termsAccepted: true,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.fullName).toBe("Alice");
      expect(result.data.email).toBe("alice@example.com");
    }
  });

  it("rejects termsAccepted = false", () => {
    const result = signUpInputSchema.safeParse({
      fullName: "Alice",
      email: "alice@example.com",
      password: "Password1",
      termsAccepted: false,
    });
    expect(result.success).toBe(false);
  });
});

describe("savedPlaceInputSchema", () => {
  it("defaults icon to map-pin and sortOrder to 0", () => {
    const result = savedPlaceInputSchema.parse({
      label: "Home",
      addressText: "221B Baker Street",
      latitude: 12.9716,
      longitude: 77.5946,
    });
    expect(result.icon).toBe("map-pin");
    expect(result.sortOrder).toBe(0);
  });

  it("rejects an out-of-range latitude", () => {
    expect(
      savedPlaceInputSchema.safeParse({
        label: "Nowhere",
        addressText: "x",
        latitude: 200,
        longitude: 0,
      }).success,
    ).toBe(false);
  });
});

describe("emergencyContactInputSchema", () => {
  it("accepts a valid E.164 number", () => {
    expect(
      emergencyContactInputSchema.safeParse({
        name: "Priya",
        relationship: "sister",
        phoneE164: "+919812345678",
      }).success,
    ).toBe(true);
  });

  it("rejects a non-E.164 number", () => {
    expect(
      emergencyContactInputSchema.safeParse({
        name: "Priya",
        relationship: "sister",
        phoneE164: "09812345678",
      }).success,
    ).toBe(false);
  });
});

describe("releaseCreateInputSchema", () => {
  it("rejects a version name that isn't semver-shaped", () => {
    expect(
      releaseCreateInputSchema.safeParse({
        versionName: "v2",
        versionCode: 200,
        releaseNotes: "notes",
        isMandatory: false,
        apkFileName: "cue.apk",
        apkSizeBytes: 1000,
      }).success,
    ).toBe(false);
  });

  it("rejects an APK over 200MB", () => {
    expect(
      releaseCreateInputSchema.safeParse({
        versionName: "2.0.0",
        versionCode: 200,
        releaseNotes: "notes",
        isMandatory: false,
        apkFileName: "cue.apk",
        apkSizeBytes: 201 * 1024 * 1024,
      }).success,
    ).toBe(false);
  });
});

describe("adminInviteInputSchema", () => {
  it("defaults sendInviteNow to true", () => {
    const result = adminInviteInputSchema.parse({
      fullName: "Nadia Perera",
      email: "nadia@cue.app",
      role: "admin",
    });
    expect(result.sendInviteNow).toBe(true);
  });
});

describe("adminSignInInputSchema", () => {
  it("accepts any non-empty password, not just ones meeting the strength rule", () => {
    const result = adminSignInInputSchema.safeParse({ email: "Amara@Cue.App", password: "short" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("amara@cue.app");
  });

  it("rejects an empty password", () => {
    expect(adminSignInInputSchema.safeParse({ email: "amara@cue.app", password: "" }).success).toBe(false);
  });

  it("rejects an invalid email", () => {
    expect(adminSignInInputSchema.safeParse({ email: "not-an-email", password: "x" }).success).toBe(false);
  });
});

describe("adminForgotPasswordInputSchema", () => {
  it("normalizes email casing", () => {
    const result = adminForgotPasswordInputSchema.parse({ email: "Amara@Cue.App" });
    expect(result.email).toBe("amara@cue.app");
  });
});

describe("adminResetPasswordInputSchema", () => {
  it("applies the same strength rule as signup", () => {
    expect(adminResetPasswordInputSchema.safeParse({ password: "short" }).success).toBe(false);
    expect(adminResetPasswordInputSchema.safeParse({ password: "Password1" }).success).toBe(true);
    // Supabase's live rule also needs a capital and a lowercase letter.
    expect(adminResetPasswordInputSchema.safeParse({ password: "password1" }).success).toBe(false);
    expect(adminResetPasswordInputSchema.safeParse({ password: "PASSWORD1" }).success).toBe(false);
  });
});

describe("emergencyContactsInputSchema", () => {
  const contact = { name: "Priya", relationship: "sister", phoneE164: "+919812345678" };
  it("accepts up to four contacts, and none", () => {
    expect(emergencyContactsInputSchema.safeParse([]).success).toBe(true);
    expect(emergencyContactsInputSchema.safeParse([contact, contact, contact, contact]).success).toBe(true);
  });
  it("rejects a fifth contact", () => {
    expect(emergencyContactsInputSchema.safeParse([contact, contact, contact, contact, contact]).success).toBe(false);
  });
});
