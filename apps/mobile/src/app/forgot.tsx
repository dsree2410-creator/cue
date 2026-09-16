import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function ForgotScreen() {
  const chrome = useAppChrome("forgot");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="forgot" />
    </AppShell>
  );
}
