import localFont from "next/font/local";

// Self-hosted via next/font/local (preloaded, font-display: swap, no CLS) —
// see src/styles/tokens/typography.css for how these CSS variables feed the
// design system's --font-primary/--font-display/--font-ui tokens.
export const bitter = localFont({
  src: [
    { path: "../fonts/Bitter-VariableFont_wght.ttf", weight: "100 900", style: "normal" },
    { path: "../fonts/Bitter-Italic-VariableFont_wght.ttf", weight: "100 900", style: "italic" },
  ],
  variable: "--font-bitter",
  display: "swap",
});

export const albertSans = localFont({
  src: [
    { path: "../fonts/AlbertSans-VariableFont_wght.ttf", weight: "100 900", style: "normal" },
    { path: "../fonts/AlbertSans-Italic-VariableFont_wght.ttf", weight: "100 900", style: "italic" },
  ],
  variable: "--font-albert-sans",
  display: "swap",
});

export const caacupeOne = localFont({
  src: [{ path: "../fonts/CaacupeOne-Regular.ttf", weight: "400", style: "normal" }],
  variable: "--font-caacupe",
  display: "swap",
});

export const fontVariables = `${bitter.variable} ${albertSans.variable} ${caacupeOne.variable}`;
