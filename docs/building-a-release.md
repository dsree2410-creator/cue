# Building and publishing a release APK

How a Cue release is made: a standalone APK built on EAS, then uploaded and
published in the super-admin portal (see `release-and-update-flow.md` for what
publishing does). About an hour, mostly waiting for the build.

The development build used for testing can't be released: it loads the app's
JavaScript from Metro (`pnpm start`) and is a debug build. The `production`
profile in `apps/mobile/eas.json` builds a standalone APK with the JavaScript
inside.

## Once: the app's two settings on EAS

The release build runs on EAS's servers, which don't get `.env.local` (it is
gitignored). Copy its two values into EAS's "production" environment. Both are
public by design (the anon key is not a secret; never put a service-role key here).

```bash
cd apps/mobile
npx eas-cli env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value "<URL from .env.local>" --visibility plaintext
npx eas-cli env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<anon key from .env.local>" --visibility plaintext
```

Check with `npx eas-cli env:list --environment production`. Without them the
APK builds but stops at launch with "Missing required environment variable".

## Each release

1. **Version.** In `apps/mobile/app.config.ts`, set `MAJOR`/`MINOR`/`PATCH`
   higher than the last published release (the version code is derived from
   them and must always increase; Android won't install a lower one over a
   higher one). The first release is 1.0.0, version code 10000.
2. **Build:** `npx eas-cli build --profile production --platform android`
   (from `apps/mobile`). When it finishes, download the `.apk` from the link.
3. **Check it on a phone** before publishing: install it, open it **without**
   `pnpm start` running, sign in, search a place, start guiding.
4. **Publish** in the super-admin portal: new release with the same version
   name and code as step 1, upload the `.apk`, then publish. The portal checks
   the file's size and checksum before publishing.

## Keep

- **The signing key** is kept by EAS (`npx eas-cli credentials`). Every release
  must be signed with it; if it is lost, existing installs can never be updated.
  Never delete it.
- The APK is built for 64-bit ARM phones only (`arm64-v8a`), like the
  development build: the glasses-camera library ships only that.

## Known issue fixed (2026-11-26)

The first production build failed in Gradle's `createBundleReleaseJsAndAssets`
step (the release build bundles the JavaScript itself; development builds load
it from Metro, so they never run this): `Cannot find module 'babel-preset-expo'`.
`babel.config.js` names that preset, but it was only an indirect dependency
(through `expo`), so it wasn't always findable. It is now a direct devDependency
of `apps/mobile` (`~57.0.12`, the version Expo SDK 57 uses). Reproduced and
checked locally: the release bundle builds with it.
