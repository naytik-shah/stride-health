"use client";

import { CalendarDaysIcon, DumbbellIcon, HouseIcon, UsersIcon, UtensilsIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/today", label: "Home", icon: HouseIcon, on: "bg-iron text-on-colour" },
  { href: "/workout", label: "Workout", icon: DumbbellIcon, on: "bg-lift text-on-colour" },
  { href: "/friends", label: "Friends", icon: UsersIcon, on: "bg-iron text-on-colour" },
  { href: "/food", label: "Food", icon: UtensilsIcon, on: "bg-food text-on-colour" },
  { href: "/history", label: "History", icon: CalendarDaysIcon, on: "bg-iron text-on-colour" },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 select-none border-t bg-mat pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid h-nav max-w-page grid-cols-5">
        {TABS.map(({ href, label, icon: Icon, on }) => {
          const active = path.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className="flex h-full flex-col items-center justify-center gap-0.5 text-small">
                <span className={cn("grid h-7 w-13 place-items-center rounded-full", active && on)}><Icon aria-hidden className="size-6" /></span>
                <span className={active ? "font-bold" : "font-medium text-iron-soft"}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
