import type { Metadata } from "next";
import type { ReactNode } from "react";
import { fontVariables } from "@/theme/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cue",
  description: "AI-powered assistive glasses that speak short alerts, so you decide where to move.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
