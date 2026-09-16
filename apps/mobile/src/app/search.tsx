import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function SearchScreen() {
  const chrome = useAppChrome("search");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="search" />
    </AppShell>
  );
}
