import { ChevronLeftIcon, SettingsIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function TopBar({ title, note, back, colour, settings = true }: { title: string; note?: string; back?: string; colour?: "lift" | "food"; settings?: boolean }) {
  return (
    <header className={cn("flex min-h-16 items-center gap-2 px-edge py-2", { "bg-lift text-on-colour": colour === "lift", "bg-food text-on-colour": colour === "food", "bg-mat": !colour })}>
      {back && <Link href={back} aria-label="Back" className="-ml-3 grid size-tap place-items-center"><ChevronLeftIcon className="size-7" /></Link>}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-title">{title}</h1>
        {note && <p className={cn("text-small", !colour && "text-iron-soft")}>{note}</p>}
      </div>
      {settings && <Link href="/settings" aria-label="Settings" className="-mr-3 grid size-tap place-items-center"><SettingsIcon className="size-6" /></Link>}
    </header>
  );
}
