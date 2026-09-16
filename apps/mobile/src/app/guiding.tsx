import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { services } from "@/services/container.ts";

export default function GuidingScreen() {
  const chrome = useAppChrome("guiding", {
    onStopGuiding: () => services.detection.stopGuiding(),
  });
  return (
    <AppShell {...chrome} scroll={false}>
      <ScreenPlaceholder routeName="guiding" />
    </AppShell>
  );
}
