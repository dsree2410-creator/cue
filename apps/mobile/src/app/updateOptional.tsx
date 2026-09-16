import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

/** M8 design-gap screen — no counterpart in the design bundle. */
export default function UpdateOptionalScreen() {
  const chrome = useAppChrome("updateOptional");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="updateOptional" />
    </AppShell>
  );
}
