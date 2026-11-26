import { useCallback } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect } from "expo-router";

/**
 * Runs `onBackPress` for Android's hardware back key only while this route
 * is focused — required because Expo Router's Stack keeps prior screens
 * mounted (just not visible), so a plain `useEffect` subscription would
 * keep firing for a screen the user already left.
 *
 * Returning `true` from `onBackPress` (or handling the action) marks the
 * event as consumed and stops React Navigation's default pop-to-previous;
 * returning `false` lets that default happen.
 */
export function useHardwareBack(onBackPress: () => boolean): void {
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", onBackPress);
      return () => subscription.remove();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [onBackPress]),
  );
}
