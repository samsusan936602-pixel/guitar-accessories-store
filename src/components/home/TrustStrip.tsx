import { Headphones, RotateCcw, Truck } from "lucide-react";

const promises = [
  {
    title: "Easy delivery",
    detail: "Free shipping on orders over $50",
    icon: Truck,
  },
  {
    title: "Room to decide",
    detail: "30-day returns",
    icon: RotateCcw,
  },
  {
    title: "Human help",
    detail: "Questions? We’re musicians too.",
    icon: Headphones,
  },
];

export function TrustStrip() {
  return (
    <section
      id="stories"
      className="scroll-mt-32 px-5 py-16 sm:px-8 sm:py-20 lg:px-10"
      aria-labelledby="community-story"
    >
      <div className="mx-auto grid max-w-[1360px] overflow-hidden rounded-lg border border-line bg-paper-strong lg:grid-cols-[1.25fr_0.75fr]">
        <figure className="flex flex-col justify-center border-b border-line p-8 sm:p-12 lg:border-b-0 lg:border-r">
          <blockquote
            id="community-story"
            className="font-display text-3xl font-semibold leading-tight text-forest sm:text-4xl"
          >
            “JASNGUY QUAVENTA has the little things that make a huge difference.”
          </blockquote>
          <figcaption className="mt-6 text-sm font-semibold text-forest-soft">
            Marcus H., Nashville
          </figcaption>
        </figure>

        <div className="grid divide-y divide-line">
          {promises.map(({ title, detail, icon: Icon }) => (
            <div key={title} className="flex items-center gap-4 px-7 py-6">
              <Icon
                aria-hidden="true"
                className="size-5 shrink-0 text-terracotta"
                strokeWidth={1.75}
              />
              <div>
                <h3 className="text-sm font-semibold text-forest">{title}</h3>
                <p className="mt-1 text-sm text-forest-soft">{detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
