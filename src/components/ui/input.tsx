import * as React from "react";
import { cn } from "@/lib/utils";

/** 16 px text or larger, so iPhones do not zoom in when it is tapped. */
export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "min-h-14 w-full min-w-0 rounded-corner border-2 border-lift bg-mat px-3.5 text-body text-iron placeholder:text-iron-soft focus:outline-3 focus:outline-offset-2 focus:outline-now aria-invalid:border-live disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-bold">{label}</span>
      {children}
      {hint && !error && <span className="mt-1.5 block text-small text-iron-soft">{hint}</span>}
      {error && <span className="mt-1.5 block text-small font-semibold text-live">{error}</span>}
    </label>
  );
}
