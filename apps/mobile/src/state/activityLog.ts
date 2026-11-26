import { useEffect, useState } from "react";
import type { StatusTone } from "@/components/ds/StatusAlert.tsx";

export interface LogEntry {
  id: string;
  tone: StatusTone;
  title: string;
  detail: string;
  time: string;
}

type Listener = (entries: LogEntry[]) => void;

/**
 * M17: "In-memory only for the current app session, capped at 12 entries
 * (matching the prototype's `slice(0, 12)`)." A module-level singleton
 * (like SpeechController/services) rather than per-screen state, since Log
 * and Guiding both need to see the same history regardless of which one
 * pushed to it. Guiding's own "up to 4" live feed is separate — the
 * prototype resets that per route (`alerts: []` in startGuiding) while this
 * log persists across routes for the whole session, so it's simplest as a
 * screen-local array there rather than pulled from this store.
 */
class ActivityLogStore {
  private entries: LogEntry[] = [];
  private listeners = new Set<Listener>();

  push(entry: Omit<LogEntry, "id">): LogEntry {
    const withId: LogEntry = { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
    this.entries = [withId, ...this.entries].slice(0, 12);
    this.listeners.forEach((l) => l(this.entries));
    return withId;
  }

  getAll(): LogEntry[] {
    return this.entries;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Forget everything: on sign-out and sign-in, so one account never sees
   * another's history (2026-11-23: the log survived a change of account). */
  clear(): void {
    this.entries = [];
    this.listeners.forEach((l) => l(this.entries));
  }

  /** Test-only hook — this is a module-level singleton shared by every
   * screen, so tests need a way back to empty between cases. */
  __reset(): void {
    this.clear();
  }
}

export const activityLog = new ActivityLogStore();

export function useActivityLog(): LogEntry[] {
  const [entries, setEntries] = useState(activityLog.getAll());
  useEffect(() => activityLog.subscribe(setEntries), []);
  return entries;
}

/** `now()` from the prototype — "H:MM", no leading zero on the hour. */
export function nowClock(): string {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}
