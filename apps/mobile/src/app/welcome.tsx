import { Image, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { SpokenLineStrip } from "@/components/chrome/SpokenLineStrip.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { authCopy } from "@/copy/index.ts";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { space } from "@/theme/spacing.ts";

const LOGO = require("../../assets/images/cue-mark.png");

// Welcome's own outline/ghost buttons read white-on-navy normally and flip
// to navy-on-white when pressed (handoff §8 item 10 — RN's `pressed` state
// stands in for the source's `:hover`; see Button's pressedStyleOverride).
const WELCOME_PRESSED_OVERRIDE = { bg: "#fff", fg: colors.brand.navy, border: "#fff" };

/**
 * The one screen with no AppBar (`showAppBar: screen !== 'welcome'`) — it
 * uses its own larger header (logo + wordmark) instead, and shows no tab
 * bar. The spoken-line strip still applies here (handoff §4.1: "always
 * shows the last spoken sentence").
 */
export default function WelcomeScreen() {
  const speech = useSpeechController();

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.brand.navy }}>
      <View style={{ alignItems: "center", gap: space[3], paddingTop: space[4], paddingBottom: space[2] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[4] }}>
          <Image source={LOGO} style={{ height: 52, width: 52, resizeMode: "contain" }} />
          <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 34, fontWeight: typography.fontWeight.bold, color: "#fff" }}>Cue</Text>
        </View>
      </View>

      <View style={{ flex: 1, padding: space[5], gap: space[7], justifyContent: "center" }}>
        <View
          style={{
            borderRadius: 24,
            backgroundColor: "rgba(255,255,255,.05)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,.14)",
            paddingVertical: space[9],
            paddingHorizontal: space[6],
            gap: space[5],
            alignItems: "center",
          }}
        >
          <Text
            style={{
              fontFamily: typography.fontFamily.heading,
              fontSize: 42,
              lineHeight: 42 * 1.05,
              letterSpacing: -0.2,
              color: "#fff",
              textAlign: "center",
            }}
          >
            Welcome to Cue
          </Text>
          <Text style={{ fontFamily: typography.fontFamily.display, fontSize: 28, lineHeight: 28 * 1.25, color: colors.brand.amber, textAlign: "center" }}>
            Guiding your every step.
          </Text>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 18, lineHeight: 18 * 1.55, color: "#E7ECF4", textAlign: "center", maxWidth: 300 }}>
            Cue reads what is in front of you and speaks short alerts, so you decide where to move.
          </Text>
        </View>

        <View style={{ gap: space[6] }}>
          <Button
            tone="accent"
            size="lg"
            fullWidth
            onPress={() => {
              speech.speak(authCopy.goSignup);
              router.push("/signup");
            }}
          >
            Start setup
          </Button>
          <Button
            tone="outline"
            size="lg"
            fullWidth
            icon="volume-2"
            pressedStyleOverride={WELCOME_PRESSED_OVERRIDE}
            foregroundOverride="#fff"
            style={{ borderColor: "#fff" }}
            onPress={() => speech.speak(authCopy.hearHow)}
          >
            Hear how Cue works
          </Button>
          <Button
            tone="ghost"
            size="md"
            fullWidth
            pressedStyleOverride={WELCOME_PRESSED_OVERRIDE}
            foregroundOverride="#fff"
            onPress={() => {
              speech.speak(authCopy.goSignin);
              router.push("/signin");
            }}
          >
            I already have an account
          </Button>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 15, lineHeight: 15 * 1.5, color: "#B9C4D6", textAlign: "center" }}>
            Setup takes about 4 minutes. Cue speaks every step.
          </Text>
        </View>
      </View>

      <SpokenLineStrip />
    </SafeAreaView>
  );
}
