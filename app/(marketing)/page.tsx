import { Hero } from "@/components/marketing/hero";
import { RetailerStrip, Stats } from "@/components/marketing/stats";
import { Bento } from "@/components/marketing/bento";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { Pricing } from "@/components/marketing/pricing";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/footer";

export default function LandingPage() {
  return (
    <>
      <Hero />
      <RetailerStrip />
      <Stats />
      <Bento />
      <HowItWorks />
      <Pricing />
      <Faq />
      <FinalCta />
    </>
  );
}
