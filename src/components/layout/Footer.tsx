import Link from "next/link";
import { BrandMark } from "@/components/layout/BrandMark";

export function Footer() {
  return (
    <footer className="border-t border-line bg-paper-strong">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(5,1fr)]">
          <div className="max-w-xs">
            <BrandMark />
            <p className="mt-5 text-sm leading-6 text-muted">
              Thoughtful essentials for practice rooms, stages, and every song in between.
            </p>
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-forest">Shop</h2>
            <ul className="mt-4 space-y-1">
              <li><Link href="/products" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">All gear</Link></li>
              <li><Link href="/products?category=guitar-strings" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">Guitar Strings</Link></li>
              <li><Link href="/products?category=picks" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">Picks</Link></li>
              <li><Link href="/products?category=capos" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">Capos</Link></li>
              <li><Link href="/products?category=metronomes" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">Metronomes</Link></li>
              <li><Link href="/products?category=cases-storage" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">Cases &amp; Storage</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-forest">Starter kits</h2>
            <ul className="mt-4 space-y-1">
              <li><Link href="/products?category=guitar-strings" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">Fresh strings &amp; tune-up</Link></li>
              <li><Link href="/products?category=cases-storage" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">First rehearsal</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-forest">Account</h2>
            <ul className="mt-4 space-y-1">
              <li><Link href="/auth/login" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">Sign In</Link></li>
              <li><Link href="/auth/register" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">Create account</Link></li>
              <li><Link href="/account/orders" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-terracotta">Order history</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-forest">Help</h2>
            <ul className="mt-4 space-y-4 text-sm text-muted">
              <li><span>Shipping &amp; returns</span></li>
              <li><span>Care guidance</span></li>
              <li><span>Contact</span></li>
            </ul>
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-forest">Company</h2>
            <ul className="mt-4 space-y-1 text-sm text-muted">
              <li><span>Our story</span></li>
              <li><span>Journal</span></li>
              <li><span>Privacy</span></li>
              <li>
                <Link
                  href="/image-credits"
                  className="inline-flex min-h-11 items-center hover:text-terracotta"
                >
                  Image credits
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-12 border-t border-line pt-7">
          <div className="flex flex-col gap-3 text-xs text-muted sm:flex-row sm:items-end sm:justify-between">
            <p className="font-semibold uppercase tracking-[0.14em]">
              &copy; 2026 JASNGUY QUAVENTA
            </p>
            <address className="not-italic leading-5 sm:text-right">
              <span className="block font-semibold uppercase tracking-[0.14em] text-forest">
                JASNGUY QUAVENTA LLC
              </span>
              <span className="block">30 3rd St Suite 1133, San Francisco, CA 94103</span>
              <span className="block">San Francisco County</span>
            </address>
          </div>
        </div>
      </div>
    </footer>
  );
}
