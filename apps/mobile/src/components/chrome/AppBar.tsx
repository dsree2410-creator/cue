import { Image, Text, View } from "react-native";
import { IconButton } from "@/components/ds/IconButton.tsx";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { space } from "@/theme/spacing.ts";

const LOGO = require("../../../assets/images/cue-mark.png");
const LOGO_SIZE = 40;

export interface AppBarProps {
  title: string;
  /** `showLogo = !showBack` in the prototype — this component takes the
   * already-resolved flag rather than re-deriving it, so callers (and
   * their tests) don't need to duplicate routeMeta's rules. */
  showBack: boolean;
  showProfile: boolean;
  onBackPress?: () => void;
  onProfilePress?: () => void;
}

/** Ported from the prototype's `showAppBar` header
 * (Cue Prototype.dc.html:62-79) — hidden only on welcome, which uses its
 * own larger header instead (see WelcomeHeader in the welcome screen). */
export function AppBar({ title, showBack, showProfile, onBackPress, onProfilePress }: AppBarProps) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
        backgroundColor: colors.brand.navy,
        paddingVertical: space[3],
        paddingHorizontal: space[4],
      }}
    >
      <View style={{ flex: 0, flexDirection: "row", alignItems: "center", gap: space[2], minWidth: 64 }}>
        {showBack ? (
          <IconButton icon="arrow-left" accessibilityLabel="Back" tone="inverse" size="sm" onPress={onBackPress} />
        ) : (
          // Decorative: hidden from TalkBack so it is not announced before every
          // screen. 40px (the design's 32px sat visibly smaller than the 44px
          // profile button beside it); the 44px profile button already sets the
          // bar height on every screen that shows the logo, so this does not
          // change the bar's height.
          <Image
            testID="app-bar-logo"
            source={LOGO}
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            accessibilityIgnoresInvertColors
            style={{ height: LOGO_SIZE, width: LOGO_SIZE, resizeMode: "contain" }}
          />
        )}
      </View>
      <Text
        numberOfLines={1}
        accessibilityRole="header"
        style={{
          flex: 1,
          textAlign: "center",
          fontFamily: typography.fontFamily.heading,
          fontSize: 20,
          fontWeight: typography.fontWeight.semibold,
          color: "#fff",
          letterSpacing: -0.2,
        }}
      >
        {title}
      </Text>
      <View style={{ flex: 0, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: space[1], minWidth: 64 }}>
        {showProfile ? <IconButton icon="circle-user-round" accessibilityLabel="Profile" tone="inverse" size="sm" onPress={onProfilePress} /> : null}
      </View>
    </View>
  );
}
