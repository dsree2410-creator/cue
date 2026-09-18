// Phase 4 (B1): selects which service implementations
// services/container.ts wires up — the one thing apps/mobile/.env.example
// anticipated back in Phase 2 ("mock/simulated services... Real values
// arrive in Phase 4") but never built until now.
//
// Real production behavior: EXPO_PUBLIC_SERVICE_MODE unset or "real" ->
// real Supabase-backed services. Setting it to "mock" is a local-dev-only
// escape hatch, and only works in a dev build at all — a release build
// (__DEV__ false) that somehow ships with EXPO_PUBLIC_SERVICE_MODE=mock
// throws at startup instead of silently running mock services against a
// real user, closing exactly the gap the master prompt calls out
// ("Make mock services unreachable in a release build").
export type ServiceMode = "mock" | "real";

function readServiceMode(): ServiceMode {
  const requested = process.env.EXPO_PUBLIC_SERVICE_MODE;
  const mode: ServiceMode = requested === "mock" ? "mock" : "real";

  if (mode === "mock" && !__DEV__) {
    throw new Error(
      "EXPO_PUBLIC_SERVICE_MODE=mock is set, but this is a release build. " +
        "Mock services must never be reachable outside local development — refusing to start.",
    );
  }

  return mode;
}

export const SERVICE_MODE: ServiceMode = readServiceMode();
