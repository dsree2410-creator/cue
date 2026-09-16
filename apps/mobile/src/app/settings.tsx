import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function SettingsScreen() {
  const chrome = useAppChrome("settings");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="settings" />
    </AppShell>
  );
}
