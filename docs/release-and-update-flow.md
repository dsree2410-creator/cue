# Release and update flow

## Lifecycle

```
draft ──(admin_release_publish, after R2 verification)──▶ published ──(admin_release_set_archived true)──▶ archived
                                                               ▲                                              │
                                                               └────────(admin_release_set_archived false)────┘
```

- **draft**: row exists, `version_name`/`version_code`/`apk_object_key` are already fixed
  (computed once, at creation, from the version identity — see below), but no client can see it
  and no download works.
- **published**: visible to admins in full; visible to the public/app only through
  `get_app_update_status` / `get_latest_release_public` / `release-download`, and only ever as
  the *current* one if it happens to have the highest `version_code` among published releases.
- **archived**: kept forever (history is never deleted). Still downloadable directly by
  `version_code` via `release-download`? No — `release-download` explicitly refuses archived
  releases (410 Gone), matching "Refuses drafts and archived releases" in Section 7.3. Once
  archived, a build is only reachable by users who already installed it.

## "Current" is always derived (D1)

There is no `is_current` column. `public.releases_with_status` (and the internal
`private.current_release()` used by anon-facing RPCs) computes it on every read:

> the published, non-archived release with the highest `version_code`

Every other published, non-archived release shows as `superseded`; every archived release shows
as `archived`. The design's sample data shows **two** releases marked "Live" at once (2.4.0 and
2.3.1) — `docs/decisions.md` (D1) records this as a sample-data bug in the design, not a rule to
implement; our seed data corrects it while preserving every other status.

## Rollback (D2)

Archiving the current release does not need any special "promote the next one" logic — because
"current" is derived, the next-highest published release simply becomes current the instant the
old one's state flips to `archived`. Tested explicitly in
`supabase/tests/005_release_derived_status.sql`.

**Real-world limitation this does not (and cannot) solve:** Android refuses to install a lower
`versionCode` over a higher one already on the device
(`INSTALL_FAILED_VERSION_DOWNGRADE`). If a user already installed the now-archived build, they
stay on it — "rollback" only changes what *new* installs/updates receive. The actual fix for an
affected user is a new release with a `version_code` higher than what they currently have. This
is exactly why `releases.version_code` is enforced (by a trigger, not just app logic) to always
be greater than every version_code that has ever existed, including archived ones — codes are
never reused.

## Update availability (D3)

`get_app_update_status(installed_version_code)` returns:

```json
{ "update_available": boolean, "update_required": boolean, "latest": { ... } | null }
```

- `update_available` = the current release's `version_code` > installed.
- `update_required` = (`update_available` AND the current release `is_mandatory`) **OR** any
  published, non-archived release with `version_code` > installed is `is_mandatory` — this
  second clause is what catches a user who skipped a mandatory build that has since been
  superseded by an optional one.
- Archiving a mandatory release removes it from that second clause — an archived mandatory
  release no longer forces an update by itself (tested explicitly, since this is the one
  genuinely non-obvious edge case in D3).

The identical rule is implemented twice — once in SQL (`public.get_app_update_status`) and once
in TypeScript (`packages/shared/src/update.ts`'s `evaluateUpdate`) — deliberately, with the same
test cases in both `supabase/tests/006_update_status.sql` and
`packages/shared/src/update.test.ts`, so the two can never silently drift apart. There is no
`minimum_supported_version_code` column; if one is added later, it slots into this same function
signature without any client changes (both booleans already exist independently).

## Download check on the phone (security audit, 2026-11-26)

The app's updater checks the downloaded APK before handing it to Android:
at least `apk_size_bytes` long, and, when the release has an `apk_sha256`
(every release published through the portal does), the same SHA-256. A file
that doesn't match is deleted and the update fails with "download failed"
instead of being installed. The hash is computed natively
(`apps/mobile/modules/cue-file-hash`), reading the file in 1 MB pieces.
Android separately refuses any update not signed with Cue's key.

## Publish-time verification (Section 7.4)

`admin-release-publish` verifies, before ever calling the DB to flip the row to `published`:

1. **Existence and size** — a `HEAD` request to R2 confirms the object exists and reads its
   `Content-Length`.
2. **File signature** — a ranged `GET` for the first 4 bytes confirms the ZIP/APK local-file-header
   magic number (`PK\x03\x04`).
3. **SHA-256 checksum** — streamed through an incremental hasher (`js-sha256`) one chunk at a
   time, so a 200 MB file is never fully buffered in an Edge Function's limited memory. The Web
   Crypto `crypto.subtle.digest` API has no incremental mode, which is why this doesn't use it.

**Not implemented, per Section 7.4's own instruction to say so plainly rather than claim
verification that wasn't built:** parsing the APK's binary manifest (`AndroidManifest.xml`) to
cross-check its embedded `versionCode`/package name against what the admin typed in. This needs
either a small APK/ZIP central-directory parser or a WASM `aapt`-equivalent; neither was built in
Phase 1. **Alternative recorded for later:** compute and compare this in CI when the APK is
built (the build pipeline already knows the true `versionCode` and package name from the build
inputs, so it can fail the build before a human ever uploads a mismatched file), or invest in a
minimal ZIP-central-directory + binary-XML parser as a follow-up Edge Function improvement.

## Object key and download link

Computed once, deterministically, at draft creation (`admin_release_create_draft`), and never
changed afterward:

```
android/releases/<version_code>/cue-<version_name>-<version_code>.apk
```

The public download link shown in the design (`https://releases.cue.app/android/cue-<name>-<code>.apk`)
is a **placeholder domain** in Phase 1 (D15 — not yet confirmed as owned). The real mechanism is
the `release-download` Edge Function (`?version=latest|<code>&source=website|in_app|admin_link`),
which 302-redirects to a presigned R2 GET URL (~5 minute expiry) and records exactly one
`release_downloads` row per successful redirect. Mapping a pretty hostname in front of that
function is Phase 3/4 deployment work, not a Phase 1 backend change.
