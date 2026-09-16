import { Image, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SpokenLineStrip } from "@/components/chrome/SpokenLineStrip.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { space } from "@/theme/spacing.ts";

const LOGO = require("../../assets/images/cue-mark.png");

/**
 * The one screen with no AppBar (`showAppBar: screen !== 'welcome'` —
 * Cue Prototype.dc.html:641) — it uses its own larger header (logo +
 * wordmark + connection status) instead, and shows no tab bar (it's a
 * setup-flow root). The spoken-line strip still applies here ("always"
 * shows the last spoken sentence — handoff §4.1). Full welcome-screen
 * content (buttons, tagline, connection state) lands with the auth
 * screens task.
 */
export default function WelcomeScreen() {
  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.brand.navy }}>
      <View style={{ alignItems: "center", gap: space[3], paddingTop: space[4], paddingBottom: space[3] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[4] }}>
          <Image source={LOGO} style={{ height: 52, width: 52, resizeMode: "contain" }} />
          <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 34, fontWeight: typography.fontWeight.bold, color: "#fff" }}>Cue</Text>
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <ScreenPlaceholder routeName="welcome" />
      </View>
      <SpokenLineStrip />
    </SafeAreaView>
  );
}
