import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function DoneScreen() {
  const chrome = useAppChrome("done");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="done" />
    </AppShell>
  );
}
