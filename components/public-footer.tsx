import Link from "next/link";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/our-farm", label: "Our Farm" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/faq", label: "FAQ" },
  { href: "/signup", label: "Join the Free Waitlist" },
  { href: "/staff", label: "Staff" },
];

export function PublicFooter() {
  return (
    <footer className="border-t border-beige bg-black">
      <section id="contact" aria-labelledby="contact-title" className="mx-auto flex max-w-[1200px] flex-col items-center gap-4 px-5 py-8 text-center text-forest md:flex-row md:justify-between md:px-8 md:py-10 md:text-left">
        <div>
          <h2 id="contact-title" className="font-serif text-3xl">Contact the Farm</h2>
          <p className="mt-1 text-sm text-ink/75">Wilderness Farms · Ponte Vedra Beach, FL</p>
        </div>
        <address className="flex flex-col items-center gap-x-8 text-base font-medium not-italic md:items-end xl:flex-row xl:items-center">
          <a className="inline-flex min-h-11 items-center underline decoration-gold underline-offset-4" href="tel:+19045213799">904-521-3799</a>
          <a className="inline-flex min-h-11 items-center break-all underline decoration-gold underline-offset-4" href="mailto:wildernessfarmspv@gmail.com">wildernessfarmspv@gmail.com</a>
          <a className="inline-flex min-h-11 items-center gap-2 underline decoration-gold underline-offset-4" href="https://www.instagram.com/wilderness_farms/" target="_blank" rel="noopener noreferrer" aria-label="Follow @wilderness_farms on Instagram (opens in a new tab)">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="2" width="20" height="20" rx="6" />
              <circle cx="12" cy="12" r="4.5" />
              <circle cx="18" cy="6" r="1.2" fill="currentColor" stroke="none" />
            </svg>
            @wilderness_farms
          </a>
        </address>
      </section>
      <div className="mx-auto hidden max-w-[1200px] gap-8 border-t border-beige px-8 py-8 md:flex md:items-end md:justify-between">
        <div>
          <p className="font-serif text-3xl text-forest">Wilderness Farms</p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink/75">
            $12 per dozen, minimum 2 dozen. Free delivery in Ponte Vedra Beach on Mondays and Wednesdays. First eggs expected March 2027.
          </p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-3 text-sm" aria-label="Footer">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-forest no-underline hover:text-forest-deep">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
