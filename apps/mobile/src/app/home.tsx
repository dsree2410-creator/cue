import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useExitOnDoubleBack } from "@/navigation/useExitOnDoubleBack.ts";

export default function HomeScreen() {
  const onRequestExitApp = useExitOnDoubleBack();
  const chrome = useAppChrome("home", { onRequestExitApp });
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="home" />
    </AppShell>
  );
}
