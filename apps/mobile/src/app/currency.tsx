import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function CurrencyScreen() {
  const chrome = useAppChrome("currency");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="currency" />
    </AppShell>
  );
}
