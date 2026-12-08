"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/calendar", label: "달력", icon: "📅" },
  { href: "/members", label: "회원", icon: "👥" },
  { href: "/warnings", label: "주의", icon: "⚠️" },
  { href: "/settings", label: "설정", icon: "⚙️", adminOnly: true },
];

export function BottomNav({ isAdmin, pendingCount }: { isAdmin: boolean; pendingCount: number }) {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-3xl">
        {tabs
          .filter((t) => isAdmin || !t.adminOnly)
          .map((t) => {
            const active = pathname.startsWith(t.href) || (t.href === "/calendar" && pathname.startsWith("/meetings"));
            return (
              <li key={t.href} className="flex-1">
                <Link
                  href={t.href}
                  className={`relative flex flex-col items-center gap-0.5 py-2 text-xs ${active ? "font-semibold text-indigo-600" : "text-slate-500"}`}
                >
                  <span className="text-lg leading-none" aria-hidden>
                    {t.icon}
                  </span>
                  {t.label}
                  {t.href === "/warnings" && pendingCount > 0 && (
                    <span className="absolute right-1/2 top-1 translate-x-5 rounded-full bg-red-600 px-1.5 text-[10px] font-bold leading-4 text-white">
                      {pendingCount}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}
