import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Slot } from "radix-ui";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-corner font-semibold whitespace-nowrap select-none transition-[transform,background-color,opacity] duration-100 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 aria-disabled:opacity-45 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        iron: "bg-iron text-on-colour",
        lift: "bg-lift text-on-colour",
        food: "bg-food text-on-colour",
        danger: "bg-live text-on-colour",
        line: "border-2 border-iron bg-mat text-iron",
        quiet: "text-iron underline decoration-line decoration-2 underline-offset-4",
        plain: "text-iron active:bg-floor",
      },
      size: {
        normal: "min-h-tap px-4 text-body",
        big: "min-h-16 px-5 text-title",
        icon: "size-tap",
      },
      wide: { true: "w-full", false: "" },
    },
    defaultVariants: { variant: "iron", size: "normal", wide: false },
  },
);

function Button({ className, variant, size, wide, asChild = false, type, ...props }:
  React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp type={asChild ? undefined : (type ?? "button")} className={cn(buttonVariants({ variant, size, wide }), className)} {...props} />;
}

export { Button, buttonVariants };
