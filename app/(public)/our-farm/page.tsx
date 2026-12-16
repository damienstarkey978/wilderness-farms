import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { EarlyAccessBand } from "@/components/early-access-band";
import { LAYING_START } from "@/lib/constants";

export const metadata: Metadata = { title: "Our Farm" };

export default function OurFarmPage() {
  return (
    <>
      <div className="mx-auto max-w-[1200px] px-5 py-8 md:px-8 md:py-24">
        <p className="text-xs font-medium tracking-[0.18em] text-sage uppercase">Ponte Vedra Beach</p>
        <h1 className="mt-3 max-w-3xl font-serif text-5xl leading-[1.08] text-forest md:text-6xl">
          Ten Years of Growing in Ponte Vedra Beach
        </h1>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-ink/80">Ten years ago, our family started Wilderness Farms on three and a half acres in Ponte Vedra Beach, Florida. We’ve spent the years since tending a small garden and a food forest, where edible plants grow together in layers, from the ground up to the treetops.</p>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-ink/80">We use organic growing methods and tend our garden without tilling. Each season, we plant cover crops to keep the soil protected. Their roots hold the earth in place, and as the plants break down, they feed the soil. That’s what regenerative farming means to us. We work to leave the soil healthier with each season.</p>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-ink/80">Now we’re getting ready to welcome 400 chickens. Each day, they’ll be free to wander from sunny fields of organically grown cover crops into the cool shade of the food forest, pecking at greens, scratching through fallen leaves, and hunting for insects beneath the trees.</p>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-ink/80">Bringing trees, forage, and animals together on the same land is called silvopasture. For our flock, it means room to roam and a choice of sun or shade throughout the day.</p>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-ink/80">Our chickens get most of their food by foraging for greens, seeds, and insects. We round out their diet with certified organic feed. We’ve never used pesticides on our plants or crops, including the cover crops our hens eat.</p>
        <div className="photo-frame mt-8 max-md:-mx-5 max-md:rounded-none max-md:shadow-none md:mt-10">
          <Image
            src="/photos/pasture-flock.jpg" alt="The flock and a black-and-white pig roaming a grassy pasture" width={1390} height={752}
            priority
            className="h-auto w-full"
          />
        </div>

        <div className="mt-16 grid items-center gap-10 md:grid-cols-2">
          <div>
            <h2 className="font-serif text-4xl text-forest">What to expect</h2>
            <ul className="mt-5 space-y-3 text-base leading-relaxed text-ink/80">
              <li>Local delivery in Ponte Vedra Beach.</li>
              <li>Mondays and Wednesdays.</li>
              <li>$12 per dozen with free delivery. Minimum 2 dozen.</li>
              <li>First eggs expected {LAYING_START}.</li>
              <li>The early access list is free and does not reserve eggs.</li>
            </ul>
            <Link
              href="/signup"
              className="waitlist-pulse mt-8 inline-flex h-12 items-center justify-center rounded-full bg-forest px-6 font-medium text-white no-underline hover:bg-forest-deep"
            >
              Join the Free Waitlist
            </Link>
          </div>
          <div className="photo-frame">
            <Image
              src="/photos/clover-hens.jpg" alt="White hens nestled among flowering clover" width={1263} height={832}
              className="h-auto w-full"
            />
          </div>
        </div>

        <div className="mt-16 grid items-center gap-10 md:grid-cols-2">
          <div className="photo-frame md:order-2">
            <Image
              src="/photos/porch-delivery.jpg"
              alt="A plain egg carton on a front-porch mat"
              width={1200}
              height={900}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          <div>
            <h2 className="font-serif text-4xl text-forest">At your door</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink/80">
              When deliveries begin, the stop is your door in Ponte Vedra Beach. Until then, a signup is only a place
              on the list.
            </p>
          </div>
        </div>

        <section className="mt-16" aria-label="From the farm">
          <h2 className="font-serif text-3xl text-forest">From the farm</h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink/75">
            Some of our hens prefer a wooden perch. Others have found a more unusual spot.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-[1.2fr_1fr] sm:items-center">
            <Image
              src="/photos/coop-roost.jpg" alt="Barred and brown hens lined up on a wooden coop perch" width={1312} height={815}
              className="h-auto w-full rounded-2xl"
            />
            <Image
              src="/photos/pig-perch.jpg" alt="Two hens perched on the back of a black-and-white pig" width={896} height={1170}
              className="h-auto w-full rounded-2xl sm:col-start-2 sm:row-start-1 sm:row-span-2"
            />
            <Image
              src="/photos/farm-with-people.jpg"
              alt="Two people standing with hens and a pig in a wooded pen"
              width={540}
              height={360}
              className="h-auto w-full rounded-2xl"
            />
          </div>
        </section>
      </div>
      <EarlyAccessBand />
    </>
  );
}
