import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { authCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

export default function DoneScreen() {
  const chrome = useAppChrome("done");
  const speech = useSpeechController();

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Password updated</Text>

      <StatusAlert tone="safe" title={authCopy.alertTitles.passwordChanged} detail={authCopy.passwordChangedDetail} chevron={false} />

      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        If you did not make this change, contact cue213133@gmail.com straight away.
      </Text>

      <View style={{ marginTop: "auto" }}>
        <Button
          tone="primary"
          size="lg"
          fullWidth
          onPress={() => {
            speech.speak(authCopy.goSignin);
            router.replace("/signin");
          }}
        >
          Sign in
        </Button>
      </View>
    </AppShell>
  );
}
