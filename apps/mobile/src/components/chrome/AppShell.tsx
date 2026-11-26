import type { ReactNode } from "react";
import { ScrollView, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppBar } from "./AppBar.tsx";
import { SpokenLineStrip } from "./SpokenLineStrip.tsx";
import { TabBar } from "@/components/ds/TabBar.tsx";
import { TAB_ITEMS, type TabId } from "@/navigation/routeMeta.ts";
import { colors } from "@/theme/colors.ts";
import { space } from "@/theme/spacing.ts";

export interface AppShellProps {
  title: string;
  showBack: boolean;
  showProfile: boolean;
  showTabBar: boolean;
  activeTab?: TabId;
  onBackPress: () => void;
  onProfilePress: () => void;
  onTabChange: (id: TabId) => void;
  children: ReactNode;
  /** Most screens scroll their content; a handful (guiding, sos) lay out a
   * fixed full-height panel instead. */
  scroll?: boolean;
  contentBackgroundColor?: string;
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * The chrome every non-welcome screen shares (Cue Prototype.dc.html's
 * `showAppBar` header, main content area, spoken-line strip, and
 * `showTabs` tab bar). Purely presentational — `useAppChrome` computes
 * every prop from the current route so this component stays easy to
 * render in isolation for tests. The welcome screen renders its own
 * header instead (see routeMeta.ts / useAppChrome.ts) and does not use
 * this shell.
 */
export function AppShell({
  title,
  showBack,
  showProfile,
  showTabBar,
  activeTab,
  onBackPress,
  onProfilePress,
  onTabChange,
  children,
  scroll = true,
  contentBackgroundColor = colors.surface.page,
  contentStyle,
}: AppShellProps) {
  const content = scroll ? (
    <ScrollView
      style={{ flex: 1, backgroundColor: contentBackgroundColor }}
      contentContainerStyle={[{ padding: space[5], gap: space[5] }, contentStyle]}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, backgroundColor: contentBackgroundColor, padding: space[5], gap: space[5] }, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView edges={showTabBar ? ["top"] : ["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.brand.navy }}>
      <AppBar title={title} showBack={showBack} showProfile={showProfile} onBackPress={onBackPress} onProfilePress={onProfilePress} />
      {content}
      <SpokenLineStrip />
      {showTabBar ? (
        <TabBar items={TAB_ITEMS} value={activeTab ?? "home"} onChange={(id) => onTabChange(id as TabId)} />
      ) : null}
    </SafeAreaView>
  );
}
