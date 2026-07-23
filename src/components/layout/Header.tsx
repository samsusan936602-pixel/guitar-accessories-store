"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Menu, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";

const navigation = [
  { label: "Shop", href: "/products" },
  { label: "Starter Kits", href: "/#starter-kits" },
  { label: "Practice & Care", href: "/products?category=guitar-strings" },
  { label: "Stories", href: "/#stories" },
] as const;

export function Header() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const { cart, fetchCart } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const userMenuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;

      if (mobileOpen && !headerRef.current?.contains(target)) {
        setMobileOpen(false);
      }

      if (userMenuOpen && !userMenuRef.current?.contains(target)) {
        setUserMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      if (userMenuOpen) {
        setUserMenuOpen(false);
        userMenuButtonRef.current?.focus();
      }

      if (mobileOpen) {
        setMobileOpen(false);
        mobileToggleRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen, userMenuOpen]);

  useEffect(() => {
    if (!authLoading && user) {
      void fetchCart();
    }
  }, [authLoading, fetchCart, user]);

  const visibleCart = user ? cart : null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setMobileOpen(false);
      router.push(`/products?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header ref={headerRef} className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-5 px-4 sm:px-6 lg:px-8">
        <BrandMark />

        <form onSubmit={handleSearch} className="relative hidden min-w-48 max-w-64 flex-1 lg:block">
          <label htmlFor="desktop-site-search" className="sr-only">
            Search JASNGUY QUAVENTA
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
            strokeWidth={1.8}
          />
          <input
            id="desktop-site-search"
            type="search"
            placeholder="Search the shop"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-11 w-full border border-line bg-paper-strong pl-11 pr-4 text-sm text-ink placeholder:text-muted"
          />
        </form>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {navigation.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="inline-flex min-h-11 items-center px-2.5 text-sm font-semibold text-forest transition-colors hover:text-terracotta"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-1 lg:flex">
          <Link
            href="/cart"
            aria-label={`Shopping bag${visibleCart?.itemCount ? `, ${visibleCart.itemCount} items` : ""}`}
            className="relative inline-flex size-11 items-center justify-center text-forest transition-colors hover:text-terracotta"
          >
            <ShoppingBag aria-hidden="true" className="size-5" strokeWidth={1.8} />
            {(visibleCart?.itemCount ?? 0) > 0 && (
              <span className="absolute right-0.5 top-0.5 flex min-h-5 min-w-5 items-center justify-center bg-terracotta px-1 text-[0.625rem] font-bold text-paper">
                {visibleCart?.itemCount}
              </span>
            )}
          </Link>

          {user ? (
            <div ref={userMenuRef} className="relative">
              <button
                ref={userMenuButtonRef}
                type="button"
                aria-expanded={userMenuOpen}
                aria-controls="account-menu"
                onClick={() => {
                  setMobileOpen(false);
                  setUserMenuOpen((open) => !open);
                }}
                className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold text-forest transition-colors hover:text-terracotta"
              >
                <UserRound aria-hidden="true" className="size-5" strokeWidth={1.8} />
                <span className="max-w-28 truncate">{user.name}</span>
              </button>
              {userMenuOpen && (
                <div
                  id="account-menu"
                  className="absolute right-0 top-full mt-2 w-52 border border-line bg-paper py-2 shadow-[0_14px_35px_rgba(23,35,31,0.14)]"
                >
                  <Link href="/account/profile" className="flex min-h-11 items-center px-4 text-sm text-ink hover:bg-paper-strong" onClick={() => setUserMenuOpen(false)}>
                    My Profile
                  </Link>
                  <Link href="/account/orders" className="flex min-h-11 items-center px-4 text-sm text-ink hover:bg-paper-strong" onClick={() => setUserMenuOpen(false)}>
                    My Orders
                  </Link>
                  <Link href="/account/addresses" className="flex min-h-11 items-center px-4 text-sm text-ink hover:bg-paper-strong" onClick={() => setUserMenuOpen(false)}>
                    Addresses
                  </Link>
                  {user.role === "admin" && (
                    <Link href="/admin/products" className="flex min-h-11 items-center px-4 text-sm text-ink hover:bg-paper-strong" onClick={() => setUserMenuOpen(false)}>
                      Admin Panel
                    </Link>
                  )}
                  <div className="mx-4 border-t border-line" />
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      void logout();
                    }}
                    className="min-h-11 w-full px-4 text-left text-sm font-semibold text-terracotta hover:bg-paper-strong"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                href="/auth/login"
                className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold text-forest transition-colors hover:text-terracotta"
              >
                <UserRound aria-hidden="true" className="size-5" strokeWidth={1.8} />
                Sign In
              </Link>
              <Link
                href="/auth/register"
                className="inline-flex min-h-11 items-center bg-forest px-4 text-sm font-semibold text-paper transition-colors hover:bg-forest-soft"
              >
                Register
              </Link>
            </>
          )}
        </div>

        <button
          ref={mobileToggleRef}
          type="button"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          onClick={() => {
            setUserMenuOpen(false);
            setMobileOpen((open) => !open);
          }}
          className="inline-flex size-11 shrink-0 items-center justify-center text-forest lg:hidden"
        >
          {mobileOpen ? (
            <X aria-hidden="true" className="size-6" strokeWidth={1.8} />
          ) : (
            <Menu aria-hidden="true" className="size-6" strokeWidth={1.8} />
          )}
        </button>
      </div>

      {mobileOpen && (
        <div id="mobile-menu" className="border-t border-line bg-paper px-4 pb-6 pt-4 lg:hidden">
          <form onSubmit={handleSearch} className="relative mb-4">
            <label htmlFor="mobile-site-search" className="sr-only">
              Search JASNGUY QUAVENTA
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
              strokeWidth={1.8}
            />
            <input
              id="mobile-site-search"
              type="search"
              placeholder="Search the shop"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-11 w-full border border-line bg-paper-strong pl-11 pr-4 text-sm text-ink placeholder:text-muted"
            />
          </form>
          <nav aria-label="Mobile navigation" className="flex flex-col">
            {navigation.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="flex min-h-11 items-center border-b border-line px-2 text-sm font-semibold text-forest hover:bg-paper-strong"
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/cart"
              className="flex min-h-11 items-center gap-3 border-b border-line px-2 text-sm font-semibold text-forest hover:bg-paper-strong"
              onClick={() => setMobileOpen(false)}
            >
              <ShoppingBag aria-hidden="true" className="size-5" strokeWidth={1.8} />
              Shopping bag ({visibleCart?.itemCount ?? 0})
            </Link>
            {user ? (
              <>
                <Link href="/account/profile" className="flex min-h-11 items-center gap-3 px-2 text-sm font-semibold text-forest hover:bg-paper-strong" onClick={() => setMobileOpen(false)}>
                  <UserRound aria-hidden="true" className="size-5" strokeWidth={1.8} />
                  Account
                </Link>
                <Link href="/account/orders" className="flex min-h-11 items-center px-10 text-sm text-ink hover:bg-paper-strong" onClick={() => setMobileOpen(false)}>
                  My Orders
                </Link>
                {user.role === "admin" && (
                  <Link href="/admin/products" className="flex min-h-11 items-center px-10 text-sm text-ink hover:bg-paper-strong" onClick={() => setMobileOpen(false)}>
                    Admin Panel
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                  className="min-h-11 px-10 text-left text-sm font-semibold text-terracotta hover:bg-paper-strong"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link href="/auth/login" className="flex min-h-11 items-center gap-3 px-2 text-sm font-semibold text-forest hover:bg-paper-strong" onClick={() => setMobileOpen(false)}>
                  <UserRound aria-hidden="true" className="size-5" strokeWidth={1.8} />
                  Sign In
                </Link>
                <Link href="/auth/register" className="flex min-h-11 items-center bg-forest px-4 text-sm font-semibold text-paper hover:bg-forest-soft" onClick={() => setMobileOpen(false)}>
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
