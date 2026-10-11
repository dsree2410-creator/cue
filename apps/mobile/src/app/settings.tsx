import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Switch } from "@/components/ds/Switch.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import type { EmergencyContactRecord } from "@/services/contracts/backend.ts";
import { mainCopy } from "@/copy/index.ts";
import { formatAlert } from "@/speech/formatAlert.ts";
import type { AlertDetail } from "@cue/shared";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";
import { space } from "@/theme/spacing.ts";

const VERBOSITY_OPTIONS: { value: AlertDetail; label: string }[] = [
  { value: "brief", label: "Brief" },
  { value: "normal", label: "Normal" },
  { value: "detailed", label: "Detailed" },
];

/** "Not set", "Priya · sister", or "Priya · sister, then 2 more" (PS7). */
function contactsSummary(contacts: EmergencyContactRecord[]): string {
  const first = contacts[0];
  if (!first) return "Not set";
  const rest = contacts.length - 1;
  return `${first.name} · ${first.relationship}${rest ? `, then ${rest} more` : ""}`;
}

const SETTINGS_EXAMPLE = {
  kind: "obstacle" as const,
  label: "Chair",
  direction: "ahead" as const,
  guidance: { kind: "sidestep" as const, side: "left" as const, feet: 2, distanceFeet: 6 },
};

export default function SettingsScreen() {
  const chrome = useAppChrome("settings");
  const speech = useSpeechController();

  const [alertDetail, setAlertDetail] = useState<AlertDetail>("normal");
  const [duckUnderTalkback, setDuckUnderTalkback] = useState(true);
  const [contacts, setContacts] = useState<EmergencyContactRecord[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      Promise.all([services.settings.getSettings(), services.emergencyContact.listContacts()]).then(([settings, contactList]) => {
        if (cancelled) return;
        setAlertDetail(settings.alertDetail);
        setDuckUnderTalkback(settings.duckUnderTalkback);
        setContacts(contactList);
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  async function pickVerbosity(value: AlertDetail, label: string) {
    setAlertDetail(value);
    await services.settings.updateSettings({ alertDetail: value });
    // An example of how a camera alert sounds at this level (the same formatter Guiding uses).
    const example = formatAlert(SETTINGS_EXAMPLE, value).sentence;
    speech.speak(mainCopy.alertDetailSet(label, example));
  }

  async function toggleDuck(value: boolean) {
    setDuckUnderTalkback(value);
    await services.settings.updateSettings({ duckUnderTalkback: value });
    speech.setDuckUnderTalkBack(value);
    speech.speak(value ? mainCopy.duckOn : mainCopy.duckOff);
  }

  async function signOut() {
    await services.auth.signOut();
    await services.sessionStorage.clear();
    router.replace("/welcome");
  }

  return (
    <AppShell {...chrome}>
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
        Alert detail
      </Text>
      <View style={{ flexDirection: "row", gap: space[3] }}>
        {VERBOSITY_OPTIONS.map((option) => {
          const active = option.value === alertDetail;
          return (
            <Pressable
              key={option.value}
              onPress={() => pickVerbosity(option.value, option.label)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={{
                flex: 1,
                minHeight: 56,
                borderRadius: 999,
                borderWidth: 2,
                borderColor: active ? colors.brand.navy : colors.border.subtle,
                backgroundColor: active ? colors.brand.navy : colors.surface.card,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontFamily: typography.fontFamily.body, fontWeight: active ? typography.fontWeight.bold : typography.fontWeight.semibold, fontSize: typography.fontSize.sm, color: active ? "#fff" : colors.brand.navy }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>{mainCopy.verbosityHint}</Text>

      <Switch checked={duckUnderTalkback} onChange={toggleDuck} label="Duck under TalkBack" description="With TalkBack on, screen messages are read by TalkBack. Directions and alerts stay in Cue's voice, so Stop always works." />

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
        Emergency
      </Text>
      <ListRow
        icon="phone"
        tone="amber"
        title="Emergency contacts"
        detail={contactsSummary(contacts)}
        onPress={() => router.push("/emergencyContact")}
      />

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
        Account
      </Text>
      <View style={{ borderWidth: 1, borderColor: colors.border.subtle, borderRadius: 16, backgroundColor: colors.surface.card, overflow: "hidden" }}>
        <ListRow icon="log-out" title="Sign out" detail="Saved places stay on your account" onPress={signOut} />
      </View>
    </AppShell>
  );
}
