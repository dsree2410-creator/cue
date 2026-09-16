import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { SpeechController } from "./SpeechController.ts";
import { authCopy } from "@/copy/index.ts";

const SpeechContext = createContext<SpeechController | null>(null);

export function SpeechProvider({ children }: { children: ReactNode }) {
  const [controller] = useState(() => new SpeechController());
  return <SpeechContext.Provider value={controller}>{children}</SpeechContext.Provider>;
}

export function useSpeechController(): SpeechController {
  const controller = useContext(SpeechContext);
  if (!controller) {
    throw new Error("useSpeechController must be used within a SpeechProvider");
  }
  return controller;
}

/** The spoken-line strip's data source: the last sentence Cue said,
 * starting with the app's cold-start line (Section 8: "Cue is ready. Tap
 * Start setup to begin."). */
export function useSpokenLine(): string {
  const controller = useSpeechController();
  const [line, setLine] = useState(() => controller.getLastSpoken() || authCopy.ready);

  useEffect(() => controller.subscribe(setLine), [controller]);

  return line;
}
