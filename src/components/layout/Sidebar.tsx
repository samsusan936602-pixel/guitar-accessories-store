"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const adminLinks = [
  { href: "/admin/products", label: "Products" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/users", label: "Users" },
];

const accountLinks = [
  { href: "/account/profile", label: "Profile" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/orders", label: "Orders" },
];

export function Sidebar({ variant = "account" }: { variant?: "account" | "admin" }) {
  const pathname = usePathname();
  const links = variant === "admin" ? adminLinks : accountLinks;

  return (
    <nav className="w-48 shrink-0">
      <h2 className="mb-4 text-sm font-semibold text-gray-900 uppercase tracking-wider">
        {variant === "admin" ? "Admin" : "My Account"}
      </h2>
      <ul className="space-y-1">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className={cn(
                "block rounded-md px-3 py-2 text-sm font-medium",
                pathname === link.href
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-gray-700 hover:bg-gray-50 hover:text-gray-900"
              )}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
