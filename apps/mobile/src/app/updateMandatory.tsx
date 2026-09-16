import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

/** M8/M9 design-gap screen — no counterpart in the design bundle. Renders
 * only Update now / Emergency call (Section 15); hardware back is already
 * blocked here (resolveCoreBack's "updateMandatory" → blocked). */
export default function UpdateMandatoryScreen() {
  const chrome = useAppChrome("updateMandatory");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="updateMandatory" />
    </AppShell>
  );
}
