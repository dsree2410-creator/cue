// Pure alert formatting (Section 7). The camera obstacle pipeline
// (src/services/perception/obstacles.ts) emits structured DetectedAlert values, never
// sentences — formatAlert is the one place that turns them into the Title
// Case title and the brief/normal/detailed sentence, so every surface
// (live feed, log, replay, TTS) renders identically from the same data.
//
// Golden-tested against all 18 strings in the prototype's SCRIPT constant
// (src/copy/script.ts) via the DEMO_ALERTS fixture below, which supplies
// the exact parameter values the design's demo script used.
import type { IconName } from "@/theme/icons.ts";
import type { StatusTone } from "@/components/ds/StatusAlert.tsx";
import type { AlertDetail } from "@cue/shared";

export type AlertKind = "path-clear" | "obstacle" | "crowded" | "step-down" | "turn-right" | "arriving";
// P4 (approved): "ahead" for an object in the middle third of the frame.
export type Direction = "left" | "right" | "ahead";

/**
 * A camera obstacle's estimated distance and, when it is in the way, the
 * sidestep that clears it (src/services/perception/geometry.ts). Feet,
 * already rounded the safe way.
 */
export type ObstacleGuidance =
  | { kind: "sidestep"; side: "left" | "right"; feet: number; distanceFeet: number }
  | { kind: "blocked"; distanceFeet: number }
  | { kind: "beside"; distanceFeet: number };

export interface DetectedAlert {
  kind: AlertKind;
  guidance?: ObstacleGuidance;
  distanceMeters?: number;
  approxDistanceMeters?: number;
  direction?: Direction;
  label?: string;
  landmark?: string;
  heightCm?: number;
  steps?: number;
}

export interface FormattedAlert {
  kind: AlertKind;
  tone: StatusTone;
  icon: IconName;
  title: string;
  sentence: string;
}

const TONE: Record<AlertKind, StatusTone> = {
  "path-clear": "safe",
  obstacle: "danger",
  crowded: "warning",
  "step-down": "warning",
  "turn-right": "safe",
  arriving: "safe",
};

const ICON: Record<AlertKind, IconName> = {
  "path-clear": "check",
  obstacle: "triangle-alert",
  crowded: "users",
  "step-down": "construction",
  "turn-right": "corner-up-right",
  arriving: "flag",
};

const TITLE: Record<AlertKind, string> = {
  "path-clear": "Path Clear",
  obstacle: "Obstacle Ahead",
  crowded: "Crowded Area",
  "step-down": "Step Down",
  "turn-right": "Turn Right",
  arriving: "Arriving",
};

function meters(n: number): string {
  return `${n} meter${n === 1 ? "" : "s"}`;
}

// The design spells out small step counts ("five steps ahead", not "5 steps
// ahead" — Cue Prototype.dc.html's SCRIPT constant, "arriving" entry).
const SMALL_NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
function spellSmallNumber(n: number): string {
  return n >= 0 && n < SMALL_NUMBER_WORDS.length ? SMALL_NUMBER_WORDS[n]! : String(n);
}

/** "one foot", "three feet", "12 feet". */
function feet(n: number): string {
  return `${spellSmallNumber(n)} ${n === 1 ? "foot" : "feet"}`;
}

function guidedObstacle(label: string, dir: Direction, g: ObstacleGuidance, detail: AlertDetail): string {
  const away = feet(g.distanceFeet);
  switch (g.kind) {
    case "sidestep":
      if (detail === "brief") return `${label}, move ${feet(g.feet)} ${g.side}.`;
      if (detail === "normal") return `${label} ahead, move ${feet(g.feet)} ${g.side}.`;
      return `${label} about ${away} ahead. Move ${feet(g.feet)} ${g.side} to pass it.`;
    case "blocked":
      if (detail === "brief") return `${label}, ${away}, blocking the way.`;
      if (detail === "normal") return `${label} ahead, about ${away}, blocking the way.`;
      return `${label} about ${away} ahead, blocking the way. Stop and find a way around.`;
    case "beside": {
      const where = dir === "ahead" ? "ahead" : `on your ${dir}`;
      if (detail === "brief") return `${label}, ${dir}, ${away}.`;
      if (detail === "normal") return `${label} ${where}, about ${away} away.`;
      return `${label} about ${away} away, ${where}. It is not in your way.`;
    }
  }
}

function sentence(alert: DetectedAlert, detail: AlertDetail): string {
  const d = alert.distanceMeters ?? 0;
  switch (alert.kind) {
    case "path-clear":
      if (detail === "brief") return "Continue.";
      if (detail === "normal") return "You can continue straight.";
      return `You can continue straight for about ${alert.approxDistanceMeters} meters.`;

    case "obstacle": {
      const label = alert.label ?? "Object";
      if (alert.guidance) return guidedObstacle(label, alert.direction ?? "ahead", alert.guidance, detail);
      // A camera obstacle whose distance could not be estimated (box cut
      // off by the frame) gets distance-free copy, never an invented number.
      if (alert.distanceMeters === undefined) {
        const dir = alert.direction ?? "ahead";
        if (detail === "brief") return `${label}, ${dir}.`;
        if (detail === "normal") return dir === "ahead" ? `${label} straight ahead.` : `${label} ahead, on your ${dir}.`;
        return dir === "ahead" ? `${label} detected straight ahead.` : `${label} detected ahead, slightly to your ${dir}.`;
      }
      if (detail === "brief") return `${label}, ${d} meters.`;
      if (detail === "normal") return `${label} detected ${d} meters ahead.`;
      if (alert.direction === "ahead") return `${label} detected ${d} meters straight ahead.`;
      return `${label} detected ${d} meters ahead, slightly to your ${alert.direction}.`;
    }

    case "crowded":
      if (detail === "brief") return "Crowd ahead.";
      if (detail === "normal") return "Slow down, several people nearby.";
      return `Slow down, several people nearby around a ${alert.landmark}.`;

    case "step-down":
      if (detail === "brief") return `Kerb, ${meters(d)}.`;
      if (detail === "normal") return `Kerb ${meters(d)} ahead, step down.`;
      return `Kerb ${meters(d)} ahead, step down about ${alert.heightCm} centimetres.`;

    case "turn-right":
      if (detail === "brief") return `Right in ${d}.`;
      if (detail === "normal") return `Turn right in ${d} meters.`;
      return `Turn right in ${d} meters onto the pavement beside the ${alert.landmark}.`;

    case "arriving":
      if (detail === "brief") return "Arrived.";
      if (alert.direction === "ahead") {
        if (detail === "normal") return "You have arrived. Entrance is straight ahead.";
        return `You have arrived. The entrance is straight ahead, ${spellSmallNumber(alert.steps ?? 0)} steps.`;
      }
      if (detail === "normal") return `You have arrived. Entrance is on your ${alert.direction}.`;
      return `You have arrived. The entrance is on your ${alert.direction}, ${spellSmallNumber(alert.steps ?? 0)} steps ahead.`;
  }
}

export function formatAlert(alert: DetectedAlert, detail: AlertDetail): FormattedAlert {
  return {
    kind: alert.kind,
    tone: TONE[alert.kind],
    icon: ICON[alert.kind],
    title: TITLE[alert.kind],
    sentence: sentence(alert, detail),
  };
}

// The exact six alerts, in order, the prototype's SCRIPT constant encodes —
// a golden-test fixture for formatAlert.test.ts only; nothing in the app
// plays it (the scripted demo was removed for the final submission).
export const DEMO_ALERTS: DetectedAlert[] = [
  { kind: "path-clear", approxDistanceMeters: 20 },
  { kind: "obstacle", distanceMeters: 2, direction: "left", label: "Chair" },
  { kind: "crowded", landmark: "bus stop" },
  { kind: "step-down", distanceMeters: 1, heightCm: 15 },
  { kind: "turn-right", distanceMeters: 5, landmark: "bakery" },
  { kind: "arriving", direction: "right", steps: 5 },
];
