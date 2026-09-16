import { useFonts } from "expo-font";
import { fontAssets } from "./fonts.ts";

// Called once from the root layout. Screens must not render their real
// content until this resolves `true` — Bitter/Caacupe One/Albert Sans are
// load-bearing for the design's type hierarchy, not a cosmetic upgrade.
export function useAppFonts(): boolean {
  const [loaded] = useFonts(fontAssets);
  return loaded;
}
