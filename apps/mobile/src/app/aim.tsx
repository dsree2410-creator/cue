import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function AimScreen() {
  const chrome = useAppChrome("aim");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="aim" />
    </AppShell>
  );
}
