import { ChevronLeftIcon, SettingsIcon } from "lucide-react";
import Link from "next/link";

/** The top of a screen: a big title on the page itself, a small note under it, and Settings at the right. */
export function TopBar({ title, note, back, settings = true }: { title: string; note?: string; back?: string; settings?: boolean }) {
  return (
    <header className="flex min-h-18 items-center gap-2 px-5 pt-3 pb-3">
      {back && <Link href={back} aria-label="Back" className="-ml-3.5 grid size-tap shrink-0 place-items-center"><ChevronLeftIcon className="size-7" /></Link>}
      <div className="min-w-0 flex-1">
        <h1 className="wide-title line-clamp-2 text-head break-words">{title}</h1>
        {note && <p className="mt-0.5 truncate text-small text-iron-soft">{note}</p>}
      </div>
      {settings && <Link href="/settings" aria-label="Settings" className="-mr-3 grid size-tap shrink-0 place-items-center"><SettingsIcon className="size-6" /></Link>}
    </header>
  );
}
