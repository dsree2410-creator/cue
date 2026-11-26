import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { UpdateProgressCard } from "@/components/update/UpdateProgressCard.tsx";
import { useApkUpdateFlow } from "@/components/update/useApkUpdateFlow.ts";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { appVersionCode } from "@/lib/version.ts";
import type { UpdateStatus } from "@/services/contracts/backend.ts";
import { updateCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

/** M8 design-gap screen — no counterpart in the design bundle. */
export default function UpdateOptionalScreen() {
  const chrome = useAppChrome("updateOptional");
  const speech = useSpeechController();
  const [status, setStatus] = useState<UpdateStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    services.update.getUpdateStatus(appVersionCode).then((result) => {
      if (cancelled) return;
      setStatus(result);
      if (result.latest) speech.speak(updateCopy.optional.spokenAvailable(result.latest.version_name));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const latest = status?.latest;
  const flow = useApkUpdateFlow(latest ?? { version_name: "", version_code: 0, apk_size_bytes: 0 });

  function later() {
    speech.speak(updateCopy.optional.spokenLater);
    router.replace("/home");
  }

  if (!latest) return <AppShell {...chrome}>{null}</AppShell>;

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>{updateCopy.optional.title}</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        {updateCopy.optional.body(latest.version_name)}
      </Text>

      <UpdateProgressCard phase={flow.phase} />

      <View style={{ marginTop: "auto", gap: 12 }}>
        {flow.phase.kind === "failed" ? (
          <Button tone="primary" size="lg" fullWidth onPress={flow.start}>
            {updateCopy.download.retry}
          </Button>
        ) : flow.phase.kind === "downloading" ? (
          <Button tone="ghost" size="md" fullWidth onPress={flow.cancel}>
            {updateCopy.download.cancel}
          </Button>
        ) : (
          <Button tone="primary" size="lg" fullWidth onPress={flow.start} disabled={flow.phase.kind === "installing"}>
            {updateCopy.optional.updateNow}
          </Button>
        )}
        <Button tone="ghost" size="md" fullWidth onPress={later} disabled={flow.phase.kind !== "idle" && flow.phase.kind !== "failed"}>
          {updateCopy.optional.later}
        </Button>
      </View>
    </AppShell>
  );
}
