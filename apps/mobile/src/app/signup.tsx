import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";

export default function SignupScreen() {
  const chrome = useAppChrome("signup");
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="signup" />
    </AppShell>
  );
}
