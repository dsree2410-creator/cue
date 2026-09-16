import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { colors } from "@/theme/colors.ts";

export default function SosScreen() {
  // Full state machine (idle → armed → counting → calling) lands with the
  // SOS task; hardware back already blocks correctly once that state is
  // threaded through here (see resolveCoreBack / useAppChrome).
  const chrome = useAppChrome("sos", { sosState: "idle" });
  return (
    <AppShell {...chrome} scroll={false} contentBackgroundColor={colors.brand.red}>
      <ScreenPlaceholder routeName="sos" />
    </AppShell>
  );
}
