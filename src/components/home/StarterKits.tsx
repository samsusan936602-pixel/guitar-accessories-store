import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import casesStorage from "@/app/assets/common-chord/cases-storage.png";
import guitarStrings from "@/app/assets/common-chord/guitar-strings.png";

const kits = [
  {
    name: "Fresh strings & tune-up",
    description: "Everything you need for a quick refresh.",
    price: "From $7.99",
    href: "/products?category=guitar-strings",
    image: guitarStrings,
  },
  {
    name: "First rehearsal",
    description: "Practical essentials for playing with others.",
    price: "Build your own",
    href: "/products?category=cases-storage",
    image: casesStorage,
  },
];

function KitImage({
  image,
  name,
}: {
  image: StaticImageData;
  name: string;
}) {
  return (
    <Image
      src={image}
      alt={`${name} accessories`}
      fill
      sizes="(min-width: 768px) 25vw, 100vw"
      className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"
    />
  );
}

export function StarterKits() {
  return (
    <section
      id="starter-kits"
      className="scroll-mt-32 bg-paper-strong px-5 py-16 sm:px-8 sm:py-20 lg:px-10"
      aria-labelledby="starter-kits-title"
    >
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-9 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-terracotta">
            Start with what matters
          </p>
          <h2
            id="starter-kits-title"
            className="mt-2 font-display text-4xl font-semibold tracking-[-0.025em] text-forest sm:text-5xl"
          >
            Start strong. Sound great.
          </h2>
          <p className="mt-3 leading-7 text-forest-soft">
            Practical starting points made from the accessories already in our
            collection.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {kits.map((kit) => (
            <Link
              key={kit.name}
              href={kit.href}
              className="group grid overflow-hidden rounded-lg border border-line bg-paper sm:grid-cols-[minmax(0,1.15fr)_minmax(220px,0.85fr)]"
            >
              <div className="relative min-h-[240px] bg-sage sm:min-h-[280px]">
                <KitImage image={kit.image} name={kit.name} />
              </div>
              <div className="flex flex-col justify-center p-6 sm:p-7">
                <h3 className="font-display text-3xl font-semibold leading-tight text-forest">
                  {kit.name}
                </h3>
                <p className="mt-3 text-sm leading-6 text-forest-soft">
                  {kit.description}
                </p>
                <p className="mt-6 font-semibold text-ink">{kit.price}</p>
                <span className="mt-5 text-sm font-semibold text-terracotta">
                  Explore this kit <span aria-hidden="true">→</span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
