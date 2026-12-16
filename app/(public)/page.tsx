import { FaqList } from "@/components/faq-list";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { EarlyAccessBand } from "@/components/early-access-band";
import { LAYING_START } from "@/lib/constants";
import { getFarm } from "@/lib/db";

const steps = [
  {
    title: "Join the List",
    body: "Be the first to know when we're ready.",
    image: "/photos/hands-eggs.jpg",
    alt: "Hands lifting brown eggs from straw",
  },
  {
    title: "Choose Your Eggs",
    body: "Order at least 2 dozen of our fresh, local eggs.",
    image: "/photos/chicks-heat-lamp.jpg",
    alt: "Chicks under a heat lamp on the farm",
  },
  {
    title: "Enjoy Farm Fresh Delivery",
    body: "We'll deliver your eggs straight to your door.",
    image: "/photos/porch-delivery.jpg",
    alt: "A plain egg carton on a front-porch mat",
  },
];

const cards = [
  {
    title: "Organic gardening",
    body: "Between harvests, we grow organic cover crops. Their roots hold soil in place while their leaves give our hens fresh greens.",
  },
  {
    title: "Regenerative agriculture",
    body: "Our hens scratch through fallen leaves and leave manure behind. Soil organisms break it all down, returning nutrients to the soil for the next crop.",
  },
  {
    title: "Agroforestry",
    body: "Chestnut and mulberry trees grow above banana plants and berry bushes. Together, these layers create shady places for our hens to forage.",
  },
  {
    title: "Silvopasture",
    body: "We raise our flock among trees and pasture grasses. As the day warms up, our hens can move from sunny patches to cooler ground under the trees.",
  },
];

function HensMenu() {
  return (
    <section className="mx-auto max-w-[1200px] px-5 pt-8 md:px-8 md:py-20">
      <div className="grid items-center gap-10 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h2 className="font-serif text-4xl leading-tight text-forest md:text-5xl">What’s on the hens’ menu?</h2>
          <p className="mt-4 leading-relaxed text-ink/80 md:text-lg">
            Our food forests grow mulberries, blueberries, blackberries, elderberries, bananas, chestnuts, apples, peaches, plums, pears, citrus fruits and more. Our hens scratch through leaves for insects, peck at fallen fruit and forage on seasonal cover crops. We supplement their diet with certified organic feed.
          </p>
        </div>
        <div className="photo-frame hidden md:block">
          <Image src="/photos/breakfast.jpg" alt="Scrambled eggs, toast, and berries on a plate" width={1200} height={900} className="h-full w-full object-cover" />
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 md:mt-10">
        {cards.map((card) => (
          <article key={card.title} className="soft-card p-5 md:p-6">
            <h3 className="font-serif text-2xl text-forest">{card.title}</h3>
            <p className="mt-2 leading-relaxed text-ink/75">{card.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function FarmHighlights() {
  const features = [
    ["No pesticides used on our crops", "M12 22V12M12 17C4 17 3 12 3 8c6 0 9 3 9 9ZM12 12c0-7 4-10 10-10 0 6-3 10-10 10Z"],
    ["Free-range chickens", "M3 8l5 3c3 1 5-1 5-4a3 3 0 0 1 6 0l3 2-3 1c0 6-3 9-8 9S3 15 3 8ZM9 19v3m5-3v3M15 4l-1-2m3 2 1-2m-2 5h.2M7 13q3 4 7 0"],
    ["Regenerative farming", "M12 18v-7m0 4-3-3m3 2 3-4M8 17a5 5 0 0 1-2-9 6 6 0 0 1 12 0 5 5 0 0 1-2 9M2 21q5-3 10-1t10 0"],
    ["Locally raised in Ponte Vedra Beach", "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"],
  ];
  return (
    <ul aria-label="Our farming practices" className="mx-auto grid max-w-[1136px] grid-cols-2 gap-x-3 gap-y-5 border-y border-beige py-5 text-forest md:grid-cols-4 md:py-7">
      {features.map(([label, path]) => (
        <li key={label} className="flex flex-col items-center gap-2 text-center">
          <svg aria-hidden="true" width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
          <span className="max-w-[12rem] text-balance text-sm font-medium leading-snug md:text-base">{label}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function HomePage() {
  await connection();
  const farm = getFarm();
  const ordering = farm.getGreenlit();
  const waitlistCount = farm.waitlistCount();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: "Wilderness Farms",
    description:
      "Fresh, locally raised eggs for Ponte Vedra Beach. Free delivery expected March 2027. $12 per dozen, minimum 2 dozen.",
    areaServed: "Ponte Vedra Beach, FL",
    priceRange: "$12",
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="px-5 pt-5 md:hidden">
        <h1 className="text-balance font-serif text-[clamp(1.875rem,8.6vw,2.625rem)] leading-[1.08] text-forest">
          From Our Family Farm to Your Front Door.
        </h1>
        <p className="mt-3 text-base leading-6 text-ink/80">
          Free-range eggs from our 3½-acre farm in Ponte Vedra Beach, where our hens forage beneath the trees and roam through organically grown cover crops.
        </p>
        <p className="mt-2 text-sm font-medium text-forest">
          <span className="whitespace-nowrap">$12 a dozen</span> with <strong className="text-forest">free delivery</strong>. Minimum 2 dozen.
        </p>
        <Link
          href="/signup"
          className="mt-4 flex min-h-12 w-full items-center justify-center rounded-full bg-forest px-4 py-3 text-base font-medium text-white no-underline active:bg-forest-deep"
        >
          {ordering ? "Order eggs" : "Join the Free Waitlist"}
        </Link>
        {!ordering && (
          <p className="mt-2 text-center text-sm text-ink/80">No payment required. No commitment. No spam.<br />First eggs expected {LAYING_START}</p>
        )}
        {waitlistCount >= 25 && !ordering && (
          <p className="mt-1 text-center text-sm text-forest">{waitlistCount} on the list</p>
        )}
      </section>
      <div className="mt-6 px-5 md:hidden"><FarmHighlights /></div>
      <section id="farm" aria-labelledby="farm-heading" className="mx-5 pt-6 md:hidden">
        <h2 id="farm-heading" className="font-serif text-4xl text-forest">Our Farm</h2>
        <p className="mt-4 leading-relaxed text-ink/80">Ten years ago, our family started Wilderness Farms on three and a half acres in Ponte Vedra Beach, Florida. We’ve spent the years since tending a small garden and a food forest, where edible plants grow together in layers, from the ground up to the treetops.</p>
        <div className="mt-5 grid h-[clamp(10rem,54vw,16rem)] grid-cols-3 grid-rows-2 gap-2">
          <Image
            src="/photos/hens-under-trees.jpg"
            alt="Brown hens standing under trees on the farm"
            width={360}
            height={540}
            className="col-span-2 row-span-2 h-full w-full rounded-2xl object-cover object-[center_65%]"
          />
          <Image
            src="/photos/hens-feeding.jpg"
            alt="Brown and white hens gathered around feed on the farm"
            width={360}
            height={540}
            className="h-full w-full rounded-xl object-cover"
          />
          <Image
            src="/photos/chicks-heat-lamp.jpg"
            alt="Chicks under a heat lamp on the farm"
            width={360}
            height={540}
            className="h-full w-full rounded-xl object-cover"
          />
        </div>
        <p className="mt-4 leading-relaxed text-ink/80">We use organic growing methods and tend our garden without tilling. Each season, we plant cover crops to keep the soil protected. Their roots hold the earth in place, and as the plants break down, they feed the soil. That’s what regenerative farming means to us. We work to leave the soil healthier with each season.</p>
        <Image
          src="/photos/farm-with-people.jpg"
          alt="Two people with hens and a pig in the wooded farm pen"
          width={540}
          height={360}
          className="mt-5 h-auto w-full rounded-2xl"
        />
        <p className="mt-4 leading-relaxed text-ink/80">Now we’re getting ready to welcome 400 chickens. Each day, they’ll be free to wander from sunny fields of organically grown cover crops into the cool shade of the food forest, pecking at greens, scratching through fallen leaves, and hunting for insects beneath the trees.</p>
        <p className="mt-4 leading-relaxed text-ink/80">Our chickens get most of their food by foraging. We’ve never used pesticides on our plants or crops, including the cover crops our hens eat.</p>
      </section>
      <div className="md:hidden"><HensMenu /></div>
      <section id="how-it-works" aria-labelledby="how-heading" className="mx-5 mt-7 border-t border-beige pt-6 pb-5 md:hidden">
        <h2 id="how-heading" className="font-serif text-4xl text-forest">How It Works</h2>
        {!ordering && (
          <p className="mt-3 leading-6 text-ink/80">
            We expect our first eggs in {LAYING_START}. Joining the list is free and doesn’t reserve eggs.
          </p>
        )}
        <ol className="mt-2 divide-y divide-beige">
          {[
            ["Choose your eggs", "Eggs are $12 per dozen with a 2-dozen minimum."],
            ["Pick a delivery day", ordering ? "Choose Monday or Wednesday." : "When orders open, choose Monday or Wednesday."],
            ["Get eggs at your door", "We deliver to your door for free in Ponte Vedra Beach."],
          ].map(([title, detail], index) => (
            <li key={title} className="flex gap-3 py-4">
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-forest font-medium text-white">{index + 1}</span>
              <div>
                <h3 className="font-serif text-2xl leading-8 text-forest">{title}</h3>
                <p className="mt-1 leading-6 text-ink/80">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link href="/signup" className="mt-3 flex min-h-12 items-center justify-center rounded-full bg-forest px-4 py-3 font-medium text-white no-underline">
          {ordering ? "Order eggs" : "Join the Free Waitlist"}
        </Link>
        {!ordering && (
          <p className="mt-4 text-sm leading-relaxed text-ink/80">
            Outside Ponte Vedra Beach? Sign up and we’ll let you know when we deliver to your area.
          </p>
        )}
      </section>
      <section id="faq" aria-labelledby="faq-heading" className="mx-5 mt-4 pb-6 md:hidden">
        <h2 id="faq-heading" className="mb-5 font-serif text-4xl text-forest">FAQ</h2>
        <FaqList />
      </section>
      <div className="hidden md:block">
      <section className="mx-auto grid max-w-[1200px] items-start gap-8 px-8 pt-6 pb-10 grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div className="rise">
          <p className="text-xs font-medium tracking-[0.18em] text-sage uppercase">
            Locally raised in Ponte Vedra Beach, FL
          </p>
          <h1 className="mt-4 font-serif text-[3.1rem] leading-[1.05] text-forest md:text-5xl lg:text-6xl xl:text-7xl">
            From Our Family Farm to Your Front Door.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink/80">
            Free-range eggs from our 3½-acre farm in Ponte Vedra Beach, where our hens forage beneath the trees and roam through organically grown cover crops.
          </p>
          <div className="mt-8 flex flex-col flex-wrap gap-3 sm:flex-row sm:items-center">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center justify-center rounded-full bg-forest px-6 text-base font-medium text-white no-underline hover:bg-forest-deep"
            >
              {ordering ? "Order eggs" : "Join the Free Waitlist"}
            </Link>
            <Link href="/our-farm" className="inline-flex h-12 items-center justify-center px-3 text-base text-forest no-underline">
              Discover Our Farm →
            </Link>
          </div>
          {!ordering && <p className="mt-3 text-sm text-ink/80">No payment required. No commitment. No spam.</p>}
          <p className="mt-4 text-sm text-ink/70">
            Launching {LAYING_START} <span className="px-2 text-gold">|</span> $12 per dozen{" "}
            <span className="px-2 text-gold">|</span> Free delivery
          </p>
        </div>
        <div className="photo-frame rise relative self-stretch">
          <Image
            src="/photos/hens-under-trees.jpg"
            alt="Brown hens standing under trees on the farm"
            width={360}
            height={540}
            priority
            className="absolute inset-0 h-full w-full object-cover object-[center_70%]"
          />
        </div>
      </section>

      <div className="px-8"><FarmHighlights /></div>
      <HensMenu />

      <section className="bg-white">
        <div className="mx-auto max-w-[1200px] px-5 py-16 md:px-8 md:py-28">
          <h2 className="text-center font-serif text-4xl text-forest md:text-5xl">Fresh Eggs in Three Simple Steps.</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <article key={step.title} className="step-card overflow-hidden">
                <div className="relative">
                  <Image src={step.image} alt={step.alt} width={900} height={680} className="aspect-[4/3] w-full object-cover" />
                  <span className="absolute top-4 left-4 flex h-9 w-9 items-center justify-center rounded-full bg-forest text-sm text-white">
                    {index + 1}
                  </span>
                </div>
                <div className="p-6">
                  <h3 className="font-serif text-2xl text-forest">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink/75">{step.body}</p>
                </div>
              </article>
            ))}
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-center text-sm leading-relaxed text-ink/70">
            This is the plan, not a booking. Ordering isn&apos;t open yet, and joining the list does not reserve eggs.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 py-16 md:grid-cols-2 md:px-8 md:py-28">
        <div className="photo-frame">
          <Image
            src="/photos/hens-feeding.jpg"
            alt="Brown and white hens gathered around feed on the farm"
            width={360}
            height={540}
            className="h-auto w-full"
          />
        </div>
        <div>
          <p className="text-xs font-medium tracking-[0.18em] text-sage uppercase">Good eggs</p>
          <h2 className="mt-3 font-serif text-4xl text-forest md:text-5xl">Simple Pricing.</h2>
          <p className="mt-5 font-serif text-3xl text-forest">Farm Fresh Eggs</p>
          <p className="mt-2 text-4xl text-forest">$12 per dozen</p>
          <p className="mt-2 text-base text-ink/75">Free delivery in Ponte Vedra Beach. Minimum 2 dozen.</p>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-ink/80">
            Fresh local eggs, conveniently delivered to your home.
          </p>
          <Link
            href="/signup"
            className="mt-8 inline-flex h-12 items-center justify-center rounded-full bg-forest px-6 font-medium text-white no-underline hover:bg-forest-deep"
          >
            Join the Free Waitlist
          </Link>
          <p className="mt-3 text-sm text-ink/70">No payment required. No commitment. No spam.</p>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 py-16 md:grid-cols-2 md:px-8 md:py-28">
          <div className="photo-frame md:order-2">
            <Image
              src="/photos/chicks-heat-lamp.jpg"
              alt="Chicks under a heat lamp on the farm"
              width={360}
              height={540}
              className="h-auto w-full"
            />
          </div>
          <div>
            <h2 className="font-serif text-4xl leading-tight text-forest md:text-5xl">Ten Years of Growing in Ponte Vedra Beach</h2>
            <p className="mt-5 text-lg leading-relaxed text-ink/80">
              For ten years, our family has tended a no-till garden and a food forest on three and a half acres. We’ve never used pesticides. Seasonal cover crops help us build healthier soil, and soon 400 chickens will be free to forage among those crops and under the trees each day. Our chickens forage for most of their food, and we supplement their diet with certified organic feed.
            </p>
            <Link href="/our-farm" className="mt-6 inline-flex h-12 items-center text-forest no-underline">
              Discover Our Farm →
            </Link>
          </div>
        </div>
      </section>

      <EarlyAccessBand />
      </div>
    </>
  );
}
