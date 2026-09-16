import { useLocalSearchParams } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ScreenPlaceholder } from "@/components/chrome/ScreenPlaceholder.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import type { ResetOrigin } from "@/navigation/backBehavior.ts";

/** Reached either from the forgot-password flow or from profile/settings'
 * change-password action; the caller passes `?from=` so back (AppBar and
 * hardware) returns to the right place (resolveChromeBack). */
export default function ResetScreen() {
  const { from } = useLocalSearchParams<{ from?: ResetOrigin }>();
  const chrome = useAppChrome("reset", { resetOrigin: from ?? "forgot" });
  return (
    <AppShell {...chrome}>
      <ScreenPlaceholder routeName="reset" />
    </AppShell>
  );
}
