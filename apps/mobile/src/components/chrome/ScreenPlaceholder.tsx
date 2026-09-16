import { Text, View } from "react-native";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";
import { space } from "@/theme/spacing.ts";

/**
 * Stand-in body for a route file wired into the navigation skeleton before
 * its real content lands (screens/flows are built screen-by-screen after
 * this one, per the working order — see the task list). Every route
 * already renders through its real AppShell/AppBar/tab-bar chrome; only
 * this inner content is temporary.
 */
export function ScreenPlaceholder({ routeName }: { routeName: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space[3], paddingVertical: space[10] }}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: typography.fontSize.h3, color: colors.text.heading }}>{routeName}</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.sm, color: colors.text.muted }}>Coming in a later task.</Text>
    </View>
  );
}
