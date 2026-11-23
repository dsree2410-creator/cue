import GuidingScreen from "./guiding.tsx";

/**
 * "Detect obstacles" from Home (2026-11-23): obstacle detection without a
 * destination, for use at home. It is the Guiding screen with no route —
 * the same camera (glasses camera when plugged in), alerts, "what's in
 * front of me" swipe, Repeat, Stop and SOS hold — and no GPS or directions.
 */
export default function DetectScreen() {
  return <GuidingScreen obstaclesOnly />;
}
