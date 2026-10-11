import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { Badge } from "@/components/ds/Badge.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { persistSetupComplete } from "@/navigation/setupGate.ts";
import { services } from "@/services/container.ts";
import { setupCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

type GestureKey = "tap" | "swipe" | "hold";

const GESTURE_ICONS: Record<GestureKey, "hand" | "move-horizontal" | "timer"> = { tap: "hand", swipe: "move-horizontal", hold: "timer" };
const GESTURE_TONES: Record<GestureKey, "teal" | "amber"> = { tap: "teal", swipe: "teal", hold: "amber" };
const GESTURE_KEYS: GestureKey[] = ["tap", "swipe", "hold"];

export default function PracticeScreen() {
  const chrome = useAppChrome("practice");
  const speech = useSpeechController();
  const [done, setDone] = useState<Record<GestureKey, boolean>>({ tap: false, swipe: false, hold: false });

  const allDone = GESTURE_KEYS.every((key) => done[key]);

  function runGesture(key: GestureKey) {
    setDone((d) => ({ ...d, [key]: true }));
    speech.speak(setupCopy.gestures[key]);
  }

  async function finishSetup() {
    await persistSetupComplete();
    speech.speak(setupCopy.finishSetup((await services.permissions.getCameraStatus()) === "granted"));
    router.replace("/home");
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Practise, don't read</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        Try each gesture now. Cue confirms it out loud. Every gesture also has a button.
      </Text>

      <View style={{ borderWidth: 1, borderColor: colors.border.subtle, borderRadius: 16, backgroundColor: colors.surface.card, overflow: "hidden" }}>
        {GESTURE_KEYS.map((key) => (
          <ListRow
            key={key}
            icon={GESTURE_ICONS[key]}
            tone={GESTURE_TONES[key]}
            title={setupCopy.gestureDefs[key].title}
            detail={setupCopy.gestureDefs[key].detail}
            chevron={false}
            trailing={<Badge tone={done[key] ? "safe" : "warning"}>{done[key] ? "Done" : "Try it"}</Badge>}
            onPress={() => runGesture(key)}
          />
        ))}
      </View>

      <View style={{ marginTop: "auto" }}>
        <Button tone="primary" size="lg" fullWidth onPress={finishSetup}>
          {allDone ? "Finish setup" : "Skip the rest"}
        </Button>
      </View>
    </AppShell>
  );
}
