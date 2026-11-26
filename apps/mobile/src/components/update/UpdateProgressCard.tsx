import { Text, View } from "react-native";
import { Card } from "@/components/ds/Card.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import type { UpdatePhase } from "./useApkUpdateFlow.ts";
import { updateCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

/** M8: "a VoiceStatus-styled progress row" — the update screens' only new
 * component, matching the brand Card's navy/amber palette VoiceStatus and
 * Home's launch card both already use. */
export function UpdateProgressCard({ phase }: { phase: UpdatePhase }) {
  if (phase.kind === "downloading") {
    return (
      <Card tone="brand" padding="lg">
        <Text
          style={{
            fontFamily: typography.fontFamily.body,
            fontWeight: typography.fontWeight.bold,
            fontSize: typography.fontSize.xs,
            letterSpacing: 1.5,
            textTransform: "uppercase",
            color: colors.brand.amber,
          }}
        >
          Downloading
        </Text>
        <View style={{ height: 8, borderRadius: 999, backgroundColor: "rgba(255,255,255,.2)", overflow: "hidden", marginTop: 12 }}>
          <View style={{ height: 8, width: `${phase.percent}%`, backgroundColor: colors.brand.amber, borderRadius: 999 }} />
        </View>
        <Text style={{ marginTop: 8, fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: "#E7ECF4" }}>{phase.percent}%</Text>
      </Card>
    );
  }

  if (phase.kind === "installing") {
    return (
      <Card tone="brand" padding="lg">
        <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 19, color: "#fff" }}>Opening the installer…</Text>
      </Card>
    );
  }

  if (phase.kind === "failed") {
    return phase.reason === "space" ? (
      <StatusAlert tone="warning" title={updateCopy.download.lowSpaceTitle} detail={updateCopy.download.lowSpaceDetail} chevron={false} />
    ) : (
      <StatusAlert tone="danger" title={updateCopy.download.failedTitle} detail={updateCopy.download.failedDetail} chevron={false} />
    );
  }

  return null;
}
