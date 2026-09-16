import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

/** M11 design-gap screen — no counterpart in the design bundle. */
export default function EmergencyContactScreen() {
  const chrome = useAppChrome("emergencyContact");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="emergencyContact" />
    </AppShell>
  );
}
