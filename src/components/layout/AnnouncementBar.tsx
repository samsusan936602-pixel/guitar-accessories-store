import { RotateCcw, Truck } from "lucide-react";

export function AnnouncementBar() {
  return (
    <aside
      aria-label="Store policies"
      className="border-b border-forest-soft bg-forest px-4 text-paper"
    >
      <div className="mx-auto flex min-h-9 max-w-7xl items-center justify-center gap-5 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] sm:gap-10">
        <span className="inline-flex items-center gap-2">
          <Truck aria-hidden="true" className="size-4 shrink-0 text-sage" strokeWidth={1.8} />
          <span>Free shipping on orders over $50</span>
        </span>
        <span className="hidden items-center gap-2 sm:inline-flex">
          <RotateCcw aria-hidden="true" className="size-4 shrink-0 text-sage" strokeWidth={1.8} />
          <span>30-day returns</span>
        </span>
      </div>
    </aside>
  );
}
