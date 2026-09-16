import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function PairingScreen() {
  const chrome = useAppChrome("pairing");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="pairing" />
    </AppShell>
  );
}
