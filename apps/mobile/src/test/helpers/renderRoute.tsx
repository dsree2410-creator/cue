import { render, type RenderOptions } from "@testing-library/react-native";
// expo-router@57's own `renderRouter` (expo-router/testing-library) calls
// @testing-library/react-native's `render()` without awaiting it — correct
// for the older, synchronous `render()` that library shipped when
// expo-router@57's testing harness was written, but RNTL v14 (this repo's
// pinned version) made `render()` async, so `renderRouter`'s un-awaited
// call leaves RNTL's `screen` global registered too late for any assertion
// right after it returns ("render function has not been called"). This
// reimplements just its wiring (mock route context + ExpoRoot), awaiting
// the render properly, until expo-router ships a testing-library build
// that accounts for RNTL v14.
// eslint-disable-next-line import/no-internal-modules
import { ExpoRoot } from "expo-router/build/ExpoRoot";
// eslint-disable-next-line import/no-internal-modules
import { store } from "expo-router/build/global-state/router-store";
import { getMockContext } from "expo-router/testing-library";
import RootLayout from "@/app/_layout.tsx";

export interface RenderRouteOptions extends RenderOptions {
  initialUrl: string;
}

/**
 * Renders one or more real route files through expo-router's actual
 * navigation machinery, reusing the app's real `_layout.tsx` (SpeechProvider
 * + Stack) so hooks that need a real navigation context — `useAppChrome`/
 * `useHardwareBack` — behave exactly as they do in the app. `routes` maps a
 * path (matching the filename under src/app/, without extension) to that
 * route's component.
 */
export async function renderRoute(routes: Record<string, () => React.ReactElement | null>, { initialUrl, ...options }: RenderRouteOptions) {
  const context = getMockContext({ _layout: RootLayout, ...routes });
  process.env.EXPO_ROUTER_IMPORT_MODE = "sync";
  const result = await render(<ExpoRoot context={context} location={initialUrl} />, options);
  return Object.assign(result, {
    getPathname: () => store.getRouteInfo().pathname,
    getSearchParams: () => store.getRouteInfo().params,
  });
}
