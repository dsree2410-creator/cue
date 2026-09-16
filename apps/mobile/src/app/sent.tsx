import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function SentScreen() {
  const chrome = useAppChrome("sent");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="sent" />
    </AppShell>
  );
}
