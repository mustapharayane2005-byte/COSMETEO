import BesoinsBlock from "@/components/BesoinsBlock";
import ConseilsHighlights from "@/components/ConseilsHighlights";
import FamilyPills from "@/components/FamilyPills";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import CadeauxSection from "@/components/CadeauxSection";
import Hero from "@/components/Hero";
import ProductSection from "@/components/ProductSection";
import TrustSection from "@/components/TrustSection";
import UniversCards from "@/components/UniversCards";
import GrandesMarques from "@/components/GrandesMarques";
import RevealObserver from "@/components/ui/RevealObserver";
import { sections } from "@/data/home";
import { getCatalogue } from "@/data/products";

/** Régénération toutes les minutes (comme le catalogue) : la section cadeaux disparaît aussi toute seule après la date de fin du thème. */
export const revalidate = 60;

export default async function HomePage() {
  const { bestSellers } = await getCatalogue();
  return (
    <>
      <Header />
      <main>
        <Hero />
        <CadeauxSection />
        <FamilyPills />
        <GrandesMarques />
        <BesoinsBlock />
        <ProductSection
          id="best-title"
          title={sections.bestSellers.title}
          subtitle={sections.bestSellers.subtitle}
          link={{ label: "Voir tout →", href: "/boutique" }}
          products={bestSellers}
          layout="carousel"
        />
        <div className="bg-[var(--fond-section)] pb-11 lg:pb-14">
          <UniversCards />
        </div>
        <ConseilsHighlights />
        <TrustSection />
      </main>
      <Footer />
      <RevealObserver />
    </>
  );
}
