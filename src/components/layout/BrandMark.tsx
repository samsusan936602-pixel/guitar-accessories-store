import Link from "next/link";

export function BrandMark() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 flex-col justify-center leading-none group"
      aria-label="JASNGUY QUAVENTA home"
    >
      <span className="font-display text-[1.15rem] font-semibold tracking-normal text-forest sm:text-[1.35rem] lg:text-[1.5rem]">
        JASNGUY QUAVENTA
      </span>
      <span className="mt-1 text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-muted transition-colors group-hover:text-terracotta">
        Made for the music in your life
      </span>
    </Link>
  );
}
