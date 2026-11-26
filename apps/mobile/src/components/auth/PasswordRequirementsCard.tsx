import { Text, View } from "react-native";
import type { PasswordRule } from "@/copy/passwordRules.ts";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { radius, elevation } from "@/theme/elevation.ts";
import { space } from "@/theme/spacing.ts";

export interface PasswordRequirementsCardProps {
  rules: readonly PasswordRule[];
  password: string;
  confirm?: string;
}

/** Ported from the signup/reset requirement cards (Cue Prototype.dc.html:
 * `pwRuleDefs`/`signupRules`/`pwRules`) — each row's ✓/· marker is
 * accompanied by a live-region label so TalkBack announces the change as
 * it happens ("Cue confirms each requirement out loud as you type"),
 * without a second competing TTS utterance from SpeechController. */
export function PasswordRequirementsCard({ rules, password, confirm }: PasswordRequirementsCardProps) {
  return (
    <View
      style={{
        backgroundColor: colors.surface.card,
        borderWidth: 1,
        borderColor: colors.border.subtle,
        borderRadius: radius.card,
        padding: space[5],
        gap: space[4],
        elevation: elevation.sm,
      }}
    >
      <Text
        style={{
          fontFamily: typography.fontFamily.body,
          fontWeight: typography.fontWeight.bold,
          fontSize: typography.fontSize.xs,
          letterSpacing: 1.5,
          textTransform: "uppercase",
          color: colors.tealRamp[800],
        }}
      >
        Requirements
      </Text>
      {rules.map((rule) => {
        const met = rule.test(password, confirm);
        return (
          <View
            key={rule.key}
            accessibilityLiveRegion="polite"
            accessibilityLabel={`${rule.text}, ${met ? "met" : "not yet met"}`}
            style={{ flexDirection: "row", alignItems: "center", gap: space[4] }}
          >
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 999,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: met ? colors.brand.green : colors.navyRamp[50],
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: typography.fontWeight.bold, color: met ? "#fff" : colors.text.body }}>{met ? "✓" : "·"}</Text>
            </View>
            <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, color: colors.text.body }}>{rule.text}</Text>
          </View>
        );
      })}
    </View>
  );
}
