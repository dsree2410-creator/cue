import { useCallback, useRef } from "react";
import { BackHandler, ToastAndroid } from "react-native";
import { shouldExitOnSecondPress } from "./backBehavior.ts";

/**
 * Android's standard "press back again to exit" pattern, for Home's
 * `exitAppWithConfirm` back action (resolveCoreBack). A bare toast rather
 * than a StatusAlert/Dialog because it must appear without taking focus
 * away from whatever the user was doing.
 */
export function useExitOnDoubleBack(): () => void {
  const lastPressAt = useRef<number | null>(null);

  return useCallback(() => {
    const now = Date.now();
    if (shouldExitOnSecondPress(now, lastPressAt.current)) {
      BackHandler.exitApp();
      return;
    }
    lastPressAt.current = now;
    ToastAndroid.show("Press back again to exit", ToastAndroid.SHORT);
  }, []);
}
