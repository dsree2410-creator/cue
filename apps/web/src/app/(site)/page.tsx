import { Hero } from "@/components/site/sections/Hero";
import { About } from "@/components/site/sections/About";
import { Features } from "@/components/site/sections/Features";
import { HowItWorks } from "@/components/site/sections/HowItWorks";
import { DownloadCta } from "@/components/site/sections/DownloadCta";
import { Faq } from "@/components/site/sections/Faq";
import { ClosingCta } from "@/components/site/sections/ClosingCta";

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
