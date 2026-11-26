import { Text, View } from "react-native";
import { useSpokenLine } from "@/speech/SpeechProvider.tsx";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { space } from "@/theme/spacing.ts";

/** Ported from Cue Prototype.dc.html:441-444 — the navy strip above the tab
 * bar that "always shows the last spoken sentence" (handoff §4.1), present
 * on every screen including welcome/setup/auth, not gated by AppBar/tab
 * visibility. Treat it as the TTS transcript surface for a sighted
 * companion glancing at the screen. */
export function SpokenLineStrip() {
  const line = useSpokenLine();
  // Hidden from the accessibility tree: SpeechController already spoke this
  // exact sentence through the TTS engine (Section 8), so exposing the text
  // to TalkBack too would announce it a second time over itself.
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space[4],
        backgroundColor: colors.navyRamp[800],
        paddingVertical: space[3],
        paddingHorizontal: space[6],
      }}
    >
      <View style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: colors.brand.amber }} />
      <Text
        numberOfLines={2}
        style={{
          flex: 1,
          fontFamily: typography.fontFamily.body,
          fontSize: typography.fontSize.sm,
          lineHeight: typography.fontSize.sm * 1.45,
          color: "#E7ECF4",
        }}
      >
        {line}
      </Text>
    </View>
  );
}
