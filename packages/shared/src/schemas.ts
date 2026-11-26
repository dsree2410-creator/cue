// Zod schemas shared by Edge Functions (Deno, via a relative import + the
// "zod" entry in supabase/functions/deno.json) and, in later phases, by the
// Android app's shared TS layer and the admin portal. Keep this file free
// of anything Node-only or Deno-only so both runtimes can import it as-is.
import { z } from "zod";

// D13: Supabase's own password policy is enforced server-side (see
// docs/decisions.md). Since 2026-11-26 (owner's choice) that policy is
// "lowercase, uppercase letters and digits", 8+ characters; this schema
// mirrors it so forms can say what's missing before submitting.
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long.")
  .regex(/[a-z]/, "Password must contain a lowercase letter.")
  .regex(/[A-Z]/, "Password must contain an uppercase letter.")
  .regex(/[0-9]/, "Password must contain at least one number.");

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.");

export const signUpInputSchema = z.object({
  fullName: z.string().trim().min(1, "A name is required.").max(120),
  email: emailSchema,
  password: passwordSchema,
  termsAccepted: z.literal(true, {
    errorMap: () => ({ message: "You must accept the terms and privacy notice." }),
  }),
});
export type SignUpInput = z.infer<typeof signUpInputSchema>;

export const savedPlaceIconSchema = z.enum([
  "house",
  "briefcase",
  "train-front",
  "stethoscope",
  "coffee",
  "map-pin",
]);
export type SavedPlaceIcon = z.infer<typeof savedPlaceIconSchema>;

export const savedPlaceInputSchema = z.object({
  label: z.string().trim().min(1, "A label is required.").max(80),
  icon: savedPlaceIconSchema.default("map-pin"),
  addressText: z.string().trim().min(1, "An address is required.").max(200),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  note: z.string().max(160).optional(),
  sortOrder: z.number().int().min(0).default(0),
});
export type SavedPlaceInput = z.infer<typeof savedPlaceInputSchema>;

export const emergencyContactInputSchema = z.object({
  name: z.string().trim().min(1, "A name is required.").max(80),
  relationship: z.string().trim().min(1, "A relationship is required.").max(40),
  phoneE164: z
    .string()
    .regex(/^\+[1-9]\d{6,14}$/, "Phone number must be in E.164 format, e.g. +919812345678."),
});
export type EmergencyContactInput = z.infer<typeof emergencyContactInputSchema>;

/** PS7: up to four, highest priority first (array order is the priority). */
export const MAX_EMERGENCY_CONTACTS = 4;
export const emergencyContactsInputSchema = z
  .array(emergencyContactInputSchema)
  .max(MAX_EMERGENCY_CONTACTS, `At most ${MAX_EMERGENCY_CONTACTS} emergency contacts.`);

export const alertDetailSchema = z.enum(["brief", "normal", "detailed"]);
export type AlertDetail = z.infer<typeof alertDetailSchema>;

export const userSettingsInputSchema = z.object({
  alertDetail: alertDetailSchema,
  spatialTone: z.boolean(),
  duckUnderTalkback: z.boolean(),
});
export type UserSettingsInput = z.infer<typeof userSettingsInputSchema>;

export const releaseCreateInputSchema = z.object({
  versionName: z.string().regex(/^\d+\.\d+\.\d+$/, "Version name must look like 1.2.3."),
  versionCode: z.number().int().positive().max(2_100_000_000),
  releaseNotes: z.string().trim().min(1, "Release notes are required.").max(4000),
  isMandatory: z.boolean(),
  apkFileName: z.string().regex(/\.apk$/i, "File name must end in .apk."),
  apkSizeBytes: z
    .number()
    .int()
    .positive()
    .max(200 * 1024 * 1024, "APK files must be 200 MB or smaller."),
});
export type ReleaseCreateInput = z.infer<typeof releaseCreateInputSchema>;

export const adminRoleSchema = z.enum(["admin", "super_admin"]);
export type AdminRole = z.infer<typeof adminRoleSchema>;

export const adminInviteInputSchema = z.object({
  fullName: z.string().trim().min(1, "A name is required.").max(120),
  email: emailSchema,
  role: adminRoleSchema,
  sendInviteNow: z.boolean().default(true),
});
export type AdminInviteInput = z.infer<typeof adminInviteInputSchema>;

export const adminAcceptInviteInputSchema = z.object({
  token: z.string().min(32),
  password: passwordSchema,
});
export type AdminAcceptInviteInput = z.infer<typeof adminAcceptInviteInputSchema>;

// ── Portal auth forms (Phase 3, W20 — no Edge Function contract of their
// own; these validate client-side before signInWithPassword /
// resetPasswordForEmail / updatePasswordWithRecoveryToken, Supabase Auth's
// own calls) ──────────────────────────────────────────────────────────────

export const adminSignInInputSchema = z.object({
  email: emailSchema,
  // Deliberately not passwordSchema's strength rule — that governs setting
  // a NEW password (signup, accept-invite, reset), not checking an
  // existing one, which a stricter regex would let this form silently
  // block on a password created before D13's Supabase policy existed.
  password: z.string().min(1, "Enter your password."),
});
export type AdminSignInInput = z.infer<typeof adminSignInInputSchema>;

export const adminForgotPasswordInputSchema = z.object({
  email: emailSchema,
});
export type AdminForgotPasswordInput = z.infer<typeof adminForgotPasswordInputSchema>;

export const adminResetPasswordInputSchema = z.object({
  password: passwordSchema,
});
export type AdminResetPasswordInput = z.infer<typeof adminResetPasswordInputSchema>;
