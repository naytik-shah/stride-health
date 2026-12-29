"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Switch as SwitchPrimitive } from "radix-ui";

export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn("relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 border-lift bg-mat transition-colors after:absolute after:-inset-2 data-checked:bg-lift disabled:opacity-50", className)}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-5 translate-x-1 rounded-full bg-lift transition-transform data-checked:translate-x-7 data-checked:bg-mat" />
    </SwitchPrimitive.Root>
  );
}
