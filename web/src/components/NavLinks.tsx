"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, LayoutGrid, Store, Trophy } from "lucide-react";

const NAV_ITEMS = [
  {
    href: "/collection",
    label: "My Binder",
    mobileLabel: "Binder",
    icon: LayoutGrid,
    iconColor: "text-[#ff6b8b]",
  },
  {
    href: "/market",
    label: "Market",
    mobileLabel: "Market",
    icon: Store,
    iconColor: "text-emerald-300",
  },
  {
    href: "/leaderboard",
    label: "Leaderboards",
    mobileLabel: "Ranks",
    icon: Trophy,
    iconColor: "text-amber-300",
  },
  {
    href: "/codex",
    label: "Card Codex",
    mobileLabel: "Codex",
    icon: BookOpen,
    iconColor: "text-sky-300",
  },
];

export function NavLinks({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();

  if (mobile) {
    return (
      <nav className="flex items-center justify-around border-t border-white/5 px-2 py-1.5 md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                active
                  ? "bg-white/10 text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${item.iconColor}`} />
              {item.mobileLabel}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="hidden items-center gap-1 md:flex">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              active
                ? "bg-white/10 text-white ring-1 ring-white/15"
                : "text-zinc-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className={`h-4 w-4 ${item.iconColor}`} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
