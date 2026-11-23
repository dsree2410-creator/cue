import { Text, View } from "react-native";
import { router } from "expo-router";
import { useEffect } from "react";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { termsCopy } from "@/copy/index.ts";
import { setTermsAgreed } from "@/state/termsAgreement.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

/** Terms of use and privacy notice, opened from Create account and Sign in. Readable on screen, with TalkBack, or aloud by Cue.
 * Ends with "I agree" / "I don't agree": without agreeing, nobody can create an account or sign in. */
export default function TermsScreen() {
  const chrome = useAppChrome("terms");
  const speech = useSpeechController();

  useEffect(() => {
    speech.speak(termsCopy.opening, { interrupt: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every paragraph as its own sentence, so "Stop" works between them.
  function readAloud() {
    speech.speak(`${termsCopy.title}. ${termsCopy.updated}.`, { interrupt: true });
    speech.speak(termsCopy.intro);
    for (const section of termsCopy.sections) {
      speech.speak(section.heading);
      section.paragraphs.forEach((p) => speech.speak(p));
    }
  }

  // The user's decision, carried back to Create account or Sign in: neither
  // goes ahead without "I agree".
  function decide(agree: boolean) {
    speech.stopAll();
    setTermsAgreed(agree);
    speech.speak(agree ? termsCopy.agreedSpoken : termsCopy.disagreedSpoken, { interrupt: true });
    if (router.canGoBack()) router.back();
    else router.replace("/welcome");
  }

  const body = { fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body };

  return (
    <AppShell {...chrome}>
      <Text accessibilityRole="header" style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>
        {termsCopy.title}
      </Text>
      <Text style={{ ...body, color: colors.text.muted }}>{termsCopy.updated}</Text>
      <Button tone="secondary" size="md" fullWidth icon="volume-2" onPress={readAloud}>
        {termsCopy.readAloud}
      </Button>
      <Text style={body}>{termsCopy.intro}</Text>

      {termsCopy.sections.map((section) => (
        <View key={section.heading} style={{ gap: 8 }}>
          <Text
            accessibilityRole="header"
            style={{ fontFamily: typography.fontFamily.body, fontWeight: typography.fontWeight.bold, fontSize: typography.fontSize.body, color: colors.text.heading }}
          >
            {section.heading}
          </Text>
          {section.paragraphs.map((p) => (
            <Text key={p} style={body}>
              {p}
            </Text>
          ))}
        </View>
      ))}

      <Button tone="primary" size="lg" fullWidth onPress={() => decide(true)}>
        {termsCopy.agree}
      </Button>
      <Button tone="outline" size="lg" fullWidth onPress={() => decide(false)}>
        {termsCopy.disagree}
      </Button>
    </AppShell>
  );
}
