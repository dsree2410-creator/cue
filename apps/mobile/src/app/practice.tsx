import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function PracticeScreen() {
  const chrome = useAppChrome("practice");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="practice" />
    </AppShell>
  );
}
