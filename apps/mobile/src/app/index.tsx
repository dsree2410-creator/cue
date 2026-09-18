import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Redirect } from "expo-router";
import { services } from "@/services/container.ts";
import { decideLaunchRoute } from "@/navigation/launchRoute.ts";
import { persistMandatoryUpdateFlag, readMandatoryUpdateFlag } from "@/navigation/updateGate.ts";
import type { RouteKey } from "@/navigation/routeMeta.ts";
import { appVersionCode } from "@/lib/version.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { updateCopy } from "@/copy/index.ts";
import { colors } from "@/theme/colors.ts";

/**
 * The very first thing the app shows. Resolves the three inputs
 * decideLaunchRoute needs — a persisted session (M15), and an update
 * check (M9/M10) — then redirects once, rather than rendering a route of
 * its own.
 */
export default function LaunchRouter() {
  const [target, setTarget] = useState<RouteKey | null>(null);
  const speech = useSpeechController();

  useEffect(() => {
    let cancelled = false;

    async function decide() {
      const [session, stickyMandatory] = await Promise.all([services.sessionStorage.load(), readMandatoryUpdateFlag()]);

      // Phase 4 (B1): a persisted session (M15) is just tokens on disk
      // until the backend client itself knows about it — this is the one
      // place in the app that already reads it before any screen renders,
      // so it's also the one place that re-establishes it. The mock's own
      // restoreSession() is a same-process no-op; the real one calls
      // Supabase's session-hydration API, which validates/refreshes the
      // access token as needed (AuthService's own comment has the detail).
      if (session) {
        try {
          await services.auth.restoreSession(session);
        } catch {
          // An unrecoverable session (e.g. a refresh token GoTrue has
          // since revoked) falls through to decideLaunchRoute below with
          // hasSession still true from the persisted copy — the first
          // authenticated call any screen makes will fail and route
          // through that screen's own existing sign-out/error handling,
          // never a crash here at launch.
        }
      }

      let mandatoryUpdateRequired = stickyMandatory;
      let optionalUpdateAvailable = false;
      try {
        const status = await services.update.getUpdateStatus(appVersionCode);
        mandatoryUpdateRequired = status.update_required;
        optionalUpdateAvailable = status.update_available && !status.update_required;
        await persistMandatoryUpdateFlag(status.update_required);
        // The previous launch was blocked on a mandatory update — tell the
        // user whether the install that followed actually took, since
        // Android reports nothing back to the app that triggered it
        // (Section 9) and this is the first moment that can be known.
        if (stickyMandatory) {
          speech.speak(status.update_required ? updateCopy.install.installedCheckStillOld : updateCopy.install.installedCheckSuccess);
        }
      } catch {
        // M10: a failed check never clears an already-sticky mandatory flag,
        // and never invents a new requirement either — `stickyMandatory`
        // (read above) is left exactly as it was.
      }

      if (!cancelled) {
        setTarget(decideLaunchRoute({ hasSession: session !== null, mandatoryUpdateRequired, optionalUpdateAvailable }));
      }
    }

    void decide();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!target) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.brand.navy }}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  return <Redirect href={`/${target}`} />;
}
