import { Pressable, Text, View } from "react-native";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { useActivityLog } from "@/state/activityLog.ts";
import { mainCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";
import { elevation, radius } from "@/theme/elevation.ts";
import { space } from "@/theme/spacing.ts";

const DOT_COLOR: Record<string, string> = { safe: colors.brand.green, danger: colors.brand.red, warning: colors.brand.amber, info: colors.brand.teal };

export default function LogScreen() {
  const chrome = useAppChrome("log");
  const speech = useSpeechController();
  const entries = useActivityLog();

  async function sendStatusSummary() {
    // Real status only: the phone's camera and location permissions, and today's alerts.
    const [cameraStatus, locationStatus] = await Promise.all([services.permissions.getCameraStatus(), services.permissions.getLocationStatus()]);
    const line = `camera ${cameraStatus === "granted" ? "on" : "off"}, location ${locationStatus === "granted" ? "on" : "off"}, ${entries.length} alerts today.`;
    speech.speak(`Status summary sent: ${line}`);
    await services.shareSheet.shareText(`Status summary: ${line}`);
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        {mainCopy.logIntro}
      </Text>

      {entries.map((entry) => (
        <Pressable
          key={entry.id}
          onPress={() => speech.speak(mainCopy.replaying(entry.title, entry.detail))}
          accessibilityRole="button"
          accessibilityLabel={`${entry.title}. ${entry.detail}. ${entry.time}. Replay this alert`}
          style={{
            backgroundColor: colors.surface.card,
            borderWidth: 1,
            borderColor: colors.border.subtle,
            borderRadius: radius.card,
            padding: space[5],
            gap: 10,
            elevation: elevation.sm,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[4] }}>
            <View style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: DOT_COLOR[entry.tone] ?? colors.brand.teal }} />
            <Text style={{ flex: 1, fontFamily: typography.fontFamily.heading, fontSize: 19, fontWeight: typography.fontWeight.semibold, color: colors.text.heading }}>
              {entry.title}
            </Text>
            <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, fontWeight: typography.fontWeight.semibold, color: colors.text.muted }}>
              {entry.time}
            </Text>
          </View>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 16, lineHeight: 16 * 1.45, color: colors.text.body }}>{entry.detail}</Text>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, fontWeight: typography.fontWeight.bold, color: colors.tealRamp[800] }}>
            Replay this alert
          </Text>
        </Pressable>
      ))}

      {entries.length === 0 ? (
        <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, color: colors.text.muted }}>{mainCopy.logEmpty}</Text>
      ) : null}

      <Button tone="ghost" size="md" fullWidth icon="share-2" style={{ marginTop: "auto" }} onPress={sendStatusSummary}>
        Send status summary
      </Button>
    </AppShell>
  );
}
