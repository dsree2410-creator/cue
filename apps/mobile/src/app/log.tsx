import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function LogScreen() {
  const chrome = useAppChrome("log");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="log" />
    </AppShell>
  );
}
