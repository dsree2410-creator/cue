import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

// Android's system "Remove animations" setting surfaces to RN as the
// platform's reduce-motion accessibility flag — matches the source's
// `@media (prefers-reduced-motion: reduce)` block (handoff §10: "all motion
// stops when Android 'remove animations' is enabled").
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
      setReduced(value);
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
