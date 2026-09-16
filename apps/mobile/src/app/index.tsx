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
