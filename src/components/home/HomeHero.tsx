import Image from "next/image";
import Link from "next/link";
import heroRehearsal from "@/app/assets/common-chord/hero-rehearsal.png";

export function HomeHero() {
  return (
    <section className="border-b border-line" aria-labelledby="home-hero-title">
      <div className="mx-auto grid max-w-[1440px] lg:grid-cols-12">
        <div className="flex items-center px-5 py-14 sm:px-8 sm:py-20 lg:col-span-4 lg:px-10 xl:px-14">
          <div className="max-w-xl">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-terracotta">
              Accessories for everyday musicians
            </p>
            <h1
              id="home-hero-title"
              className="font-display text-5xl font-semibold leading-[0.93] tracking-[-0.035em] text-forest sm:text-6xl lg:text-[4.5rem]"
            >
              Ready when inspiration shows up.
            </h1>
            <p className="mt-7 max-w-md text-base leading-7 text-forest-soft sm:text-lg">
              Thoughtfully chosen accessories that help you practice, play,
              and sound your best—every day.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/products"
                className="inline-flex min-h-12 items-center justify-center rounded-md bg-forest px-6 py-3 text-sm font-semibold text-paper transition-colors hover:bg-forest-soft"
              >
                Shop everyday gear
              </Link>
              <Link
                href="/products?category=guitar-strings"
                className="inline-flex min-h-12 items-center justify-center rounded-md border border-forest px-6 py-3 text-sm font-semibold text-forest transition-colors hover:bg-paper-strong"
              >
                Explore starter kits
              </Link>
            </div>
          </div>
        </div>

        <div className="relative aspect-[4/3] overflow-hidden bg-paper-strong lg:col-span-8 lg:min-h-[610px] lg:aspect-auto">
          <Image
            src={heroRehearsal}
            alt="Friends playing guitars together around a table of everyday music accessories"
            fill
            priority
            sizes="(min-width: 1024px) 67vw, 100vw"
            className="object-cover object-[58%_center]"
          />
        </div>
      </div>
    </section>
  );
}
