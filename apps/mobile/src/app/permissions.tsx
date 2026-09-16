import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function PermissionsScreen() {
  const chrome = useAppChrome("permissions");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="permissions" />
    </AppShell>
  );
}
