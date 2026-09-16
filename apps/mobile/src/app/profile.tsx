import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function ProfileScreen() {
  const chrome = useAppChrome("profile");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="profile" />
    </AppShell>
  );
}
