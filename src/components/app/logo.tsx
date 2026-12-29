import { APP } from "@/config/app";
import { cn } from "@/lib/utils";

/** The mark (a weight plate with three logged sets, the newest in orange) with the name beside it. */
export function Logo({ onDark = false, className }: { onDark?: boolean; className?: string }) {
  return (
    <p className={cn("flex items-center gap-2.5", className)}>
      <svg aria-hidden viewBox="64 64 384 384" className={cn("size-9 shrink-0", onDark ? "text-lift-wash" : "text-lift")}>
        <circle cx="256" cy="256" r="172" fill="none" stroke="currentColor" strokeWidth="30" />
        <g fill="currentColor"><rect x="168" y="184" width="176" height="34" rx="8" /><rect x="168" y="239" width="176" height="34" rx="8" /></g>
        <rect x="168" y="294" width="112" height="34" rx="8" className="fill-now" />
      </svg>
      <span className="wide-title text-title lowercase">{APP.name}</span>
    </p>
  );
}
