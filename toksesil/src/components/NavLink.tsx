"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children, exact }: { href: string; children: React.ReactNode; exact?: boolean }) {
  const path = usePathname();
  const active = exact ? path === href : path === href || path.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-xl px-3.5 py-2 text-[15px] font-semibold transition-colors ${active ? "bg-pencil-tint text-pencil" : "text-ink-soft hover:bg-paper hover:text-ink"}`}
    >
      {children}
    </Link>
  );
}
