import type { Metadata } from "next";
import { EarlyAccessBand } from "@/components/early-access-band";
import { FaqList } from "@/components/faq-list";

export const metadata: Metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <>
      <div className="mx-auto max-w-[860px] px-5 py-8 md:px-8 md:py-24">
        <p className="text-xs font-medium tracking-[0.18em] text-sage uppercase">Questions</p>
        <h1 className="mt-3 font-serif text-5xl text-forest md:text-6xl">FAQ</h1>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink/80">
          Straight answers about the list, the price, and delivery in Ponte Vedra Beach.
        </p>
        <div className="mt-10"><FaqList /></div>
      </div>
      <EarlyAccessBand />
    </>
  );
}
