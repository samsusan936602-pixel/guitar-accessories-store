import Link from "next/link";

export function BrandMark() {
  return (
    <Link
      href="/"
      className="group inline-flex min-h-11 flex-col justify-center leading-none"
      aria-label="Common Chord home"
    >
      <span className="font-display text-[1.65rem] font-semibold tracking-[-0.035em] text-forest">
        Common Chord
      </span>
      <span className="mt-1 text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-muted transition-colors group-hover:text-terracotta">
        Made for the music in your life
      </span>
    </Link>
  );
}
