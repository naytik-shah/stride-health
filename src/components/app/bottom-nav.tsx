"use client";

import { CalendarDaysIcon, DumbbellIcon, HouseIcon, UtensilsIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { MicButton, MicSlot } from "./mic-button";

const TABS = [
  { href: "/today", label: "Today", icon: HouseIcon },
  { href: "/workout", label: "Workout", icon: DumbbellIcon },
  null, // the mic
  { href: "/food", label: "Food", icon: UtensilsIcon },
  { href: "/history", label: "History", icon: CalendarDaysIcon },
];
const CHOICES = [
  { href: "/workout?speak=1", label: "A set", say: "Teen set leg press, 15 reps, 40 kilo", icon: DumbbellIcon, look: "bg-lift text-on-colour" },
  { href: "/food?speak=1", label: "A meal", say: "Do roti, ek katori dal, 100 gram paneer", icon: UtensilsIcon, look: "bg-food-wash text-iron" },
];

export function BottomNav() {
  const path = usePathname();
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 select-none bg-deep pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto grid h-nav max-w-page grid-cols-5">
          {TABS.map((tab) => {
            if (!tab) return <li key="mic" className="relative"><MicSlot><MicButton label="Speak" onClick={() => setChoosing(true)} /></MicSlot></li>;
            const { href, label, icon: Icon } = tab;
            const active = path.startsWith(href);
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? "page" : undefined} className={cn("flex h-full flex-col items-center justify-center gap-1.5 text-small", active ? "font-bold text-on-colour" : "font-medium text-deep-tab")}>
                  <span className={cn("grid h-8 w-13 place-items-center rounded-full", active && "bg-deep-line")}><Icon aria-hidden className="size-6" /></span>
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <Sheet centred open={choosing} onClose={() => setChoosing(false)} title="What are you logging?">
        <div className="grid grid-cols-2 gap-gap pt-2">
          {CHOICES.map(({ href, label, say, icon: Icon, look }) => (
            <Link key={href} href={href} onClick={() => setChoosing(false)} className={cn("flex min-h-41 flex-col items-center justify-center gap-2.5 rounded-corner-big px-2 py-5 text-center active:scale-[0.98]", look)}>
              <Icon aria-hidden className="size-9" />
              <b className="text-[1.625rem] leading-none">{label}</b>
              <span className="text-small text-balance">“{say}”</span>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-center text-iron-soft">Choose one, then start speaking.</p>
        <Button variant="quiet" wide className="mt-5" onClick={() => setChoosing(false)}>Cancel</Button>
      </Sheet>
    </>
  );
}
