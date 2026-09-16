// The prototype's SCRIPT constant verbatim (Cue Prototype.dc.html) — the
// six-step guiding alert cycle, each with brief/normal/detailed wording.
// formatAlert.ts's golden tests reproduce all 18 of these strings exactly.
import type { IconName } from "@/theme/icons.ts";
import type { StatusTone } from "@/components/ds/StatusAlert.tsx";

export interface ScriptEntry {
  tone: StatusTone;
  icon: IconName;
  title: string;
  brief: string;
  normal: string;
  detailed: string;
}

export const SCRIPT: readonly ScriptEntry[] = [
  { tone: "safe", icon: "check", title: "Path Clear", brief: "Continue.", normal: "You can continue straight.", detailed: "You can continue straight for about 20 meters." },
  { tone: "danger", icon: "triangle-alert", title: "Obstacle Ahead", brief: "Chair, 2 meters.", normal: "Chair detected 2 meters ahead.", detailed: "Chair detected 2 meters ahead, slightly to your left." },
  { tone: "warning", icon: "users", title: "Crowded Area", brief: "Crowd ahead.", normal: "Slow down, several people nearby.", detailed: "Slow down, several people nearby around a bus stop." },
  { tone: "warning", icon: "construction", title: "Step Down", brief: "Kerb, 1 meter.", normal: "Kerb 1 meter ahead, step down.", detailed: "Kerb 1 meter ahead, step down about 15 centimetres." },
  { tone: "safe", icon: "corner-up-right", title: "Turn Right", brief: "Right in 5.", normal: "Turn right in 5 meters.", detailed: "Turn right in 5 meters onto the pavement beside the bakery." },
  { tone: "safe", icon: "flag", title: "Arriving", brief: "Arrived.", normal: "You have arrived. Entrance is on your right.", detailed: "You have arrived. The entrance is on your right, five steps ahead." },
] as const;

export const GUIDING_ALERT_INTERVAL_MS = 2600;
