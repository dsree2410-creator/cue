import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function SigninScreen() {
  const chrome = useAppChrome("signin");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="signin" />
    </AppShell>
  );
}
