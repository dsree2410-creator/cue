import { useCallback } from "react";
import { router } from "expo-router";
import { SCREEN_TITLES } from "@/copy/screenTitles.ts";
import { isNoChromeRoute, showsBackButton, TAB_FOR_ROUTE, type RouteKey, type TabId } from "./routeMeta.ts";
import { resolveChromeBack, resolveCoreBack, type ResetOrigin, type SosState } from "./backBehavior.ts";
import { useHardwareBack } from "./useHardwareBack.ts";

export interface UseAppChromeOptions {
  /** Only meaningful for the `reset` route — where it resumes to. */
  resetOrigin?: ResetOrigin;
  /** Only meaningful for the `sos` route — blocks back while a call is
   * in progress (see resolveCoreBack). */
  sosState?: SosState;
  /** Called before hardware back navigates away from `guiding`, so the
   * screen can stop its detection engine first. */
  onStopGuiding?: () => void;
  /** Called instead of navigating when hardware back would exit the app
   * from Home. The screen owns how it confirms (e.g. a toast plus a
   * second press within a few seconds). */
  onRequestExitApp?: () => void;
}

export interface AppChrome {
  title: string;
  showBack: boolean;
  showProfile: boolean;
  showTabBar: boolean;
  activeTab: TabId | undefined;
  onBackPress: () => void;
  onProfilePress: () => void;
  onTabChange: (id: TabId) => void;
}

function goToRoute(target: RouteKey): void {
  router.replace(`/${target}`);
}

/**
 * Wires routeMeta/backBehavior's pure rules to real navigation and to
 * Android's hardware back key, and hands back a props object that spreads
 * straight into AppShell. Kept separate from AppShell itself so the shell
 * stays presentational and the routing/back-handler side effects live in
 * one tested place per route.
 */
export function useAppChrome(route: RouteKey, options: UseAppChromeOptions = {}): AppChrome {
  const { resetOrigin = "forgot", sosState, onStopGuiding, onRequestExitApp } = options;

  const onBackPress = useCallback(() => {
    const target = resolveChromeBack(route, resetOrigin);
    if (target) goToRoute(target);
  }, [route, resetOrigin]);

  const onProfilePress = useCallback(() => {
    router.push("/profile");
  }, []);

  const onTabChange = useCallback((id: TabId) => {
    goToRoute(id);
  }, []);

  const handleHardwareBack = useCallback((): boolean => {
    if (isNoChromeRoute(route)) {
      const target = resolveChromeBack(route, resetOrigin);
      if (target) {
        goToRoute(target);
        return true;
      }
      return false; // welcome: let Android's default (exit app) happen.
    }

    const action = resolveCoreBack(route, { sosState });
    switch (action.kind) {
      case "exitAppWithConfirm":
        onRequestExitApp?.();
        return true;
      case "navigate":
        goToRoute(action.to);
        return true;
      case "stopGuidingThenNavigate":
        onStopGuiding?.();
        goToRoute(action.to);
        return true;
      case "blocked":
        return true;
    }
  }, [route, resetOrigin, sosState, onStopGuiding, onRequestExitApp]);

  useHardwareBack(handleHardwareBack);

  return {
    title: SCREEN_TITLES[route] ?? "Cue",
    showBack: showsBackButton(route),
    showProfile: !isNoChromeRoute(route),
    showTabBar: !isNoChromeRoute(route),
    activeTab: TAB_FOR_ROUTE[route],
    onBackPress,
    onProfilePress,
    onTabChange,
  };
}
