import { useSyncExternalStore } from "react";

// Whether the person on Create account or Sign in has agreed to the terms
// and privacy notice. Set by the checkbox there, or by "I agree" / "I don't
// agree" at the end of the terms screen. Neither screen goes ahead without
// it. Kept in memory only: each new sign-up or sign-in starts unticked.

let agreed = false;
const listeners = new Set<() => void>();

export function termsAgreed(): boolean {
  return agreed;
}

export function setTermsAgreed(value: boolean): void {
  if (agreed === value) return;
  agreed = value;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTermsAgreed(): boolean {
  return useSyncExternalStore(subscribe, termsAgreed, termsAgreed);
}
