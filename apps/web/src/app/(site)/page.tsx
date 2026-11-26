import { Hero } from "@/components/site/sections/Hero";
import { About } from "@/components/site/sections/About";
import { Features } from "@/components/site/sections/Features";
import { HowItWorks } from "@/components/site/sections/HowItWorks";
import { DownloadCta } from "@/components/site/sections/DownloadCta";
import { Faq } from "@/components/site/sections/Faq";
import { ClosingCta } from "@/components/site/sections/ClosingCta";

// The download section reads the current release at render time
// (DownloadCta calls publicApi.getLatestRelease()). Without this the page
// would otherwise prerender once at build time and never notice a new
// release — this bounds that staleness to 60s even with no explicit
// revalidation call. src/lib/revalidate.ts's revalidateReleaseDownload()
// (wired into Tasks 43/44's publish/archive actions) clears it immediately
// instead of waiting out this window.
export const revalidate = 60;

export default function Home() {
  return (
    <>
      <Hero />
      <About />
      <Features />
      <HowItWorks />
      <DownloadCta />
      <Faq />
      <ClosingCta />
    </>
  );
}
