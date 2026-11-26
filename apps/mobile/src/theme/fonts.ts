// expo-font loading map. Registered once under one family name per typeface
// (see fontFamily in typography.ts) using the variable TTFs shipped in the
// design bundle.
//
// KNOWN RISK, NOT VERIFIED (no device/emulator in this sandbox — see
// docs/phase-2-report.md): Android's text renderer has historically not
// reliably picked intermediate weights out of a single variable-font file
// purely from a numeric `fontWeight` style, especially pre-Fabric. If a
// real device shows every weight rendering identically, the fix is to
// generate static per-weight instances (e.g. with fonttools'
// `fonttools varLib.instancer`) and register each under its own family
// name (e.g. "Bitter-SemiBold"), then have theme/typography.ts's `role()`
// select the family by weight instead of relying on `fontWeight`. Left as
// the single variable-font registration below because it cannot be
// verified either way without a device.
export const fontAssets = {
  Bitter: require("../../assets/fonts/Bitter-VariableFont_wght.ttf"),
  "Bitter-Italic": require("../../assets/fonts/Bitter-Italic-VariableFont_wght.ttf"),
  AlbertSans: require("../../assets/fonts/AlbertSans-VariableFont_wght.ttf"),
  "AlbertSans-Italic": require("../../assets/fonts/AlbertSans-Italic-VariableFont_wght.ttf"),
  CaacupeOne: require("../../assets/fonts/CaacupeOne-Regular.ttf"),
} as const;
