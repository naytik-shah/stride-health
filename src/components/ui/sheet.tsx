"use client";

import * as React from "react";
import { XIcon } from "lucide-react";
import { Dialog } from "radix-ui";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/** A panel that comes up from the bottom, within reach of the thumb. */
export function Sheet({ open, onClose, title, description, children, footer, centred = false, className }: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Title in the middle, and no X. The content must have its own way out. */
  centred?: boolean;
  className?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-iron/72 data-open:animate-in data-open:fade-in-0" />
        <Dialog.Content
          tabIndex={-1}
          onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn("fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] w-full max-w-page flex-col rounded-t-[1.75rem] bg-floor outline-none data-open:animate-in data-open:slide-in-from-bottom data-open:duration-200", className)}
        >
          <div className={cn("flex items-start justify-between gap-3 px-5 pt-6 pb-3", centred && "justify-center text-center")}>
            <div className="min-w-0">
              <Dialog.Title className={cn("wide-title", centred ? "text-head" : "text-title")}>{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1 break-words text-iron-soft">{description}</Dialog.Description>}
            </div>
            {!centred && (
              <Dialog.Close asChild>
                <Button variant="plain" size="icon" aria-label="Close" className="-mt-3 -mr-3"><XIcon className="size-6" /></Button>
              </Dialog.Close>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-[calc(1rem+env(safe-area-inset-bottom))]">{children}</div>
          {footer && <div className="border-t bg-mat px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
