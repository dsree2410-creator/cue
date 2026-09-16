import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function PlacesScreen() {
  const chrome = useAppChrome("places");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="places" />
    </AppShell>
  );
}
