"use client";

import * as React from "react";
import { XIcon } from "lucide-react";
import { Dialog } from "radix-ui";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/** A panel that comes up from the bottom, within reach of the thumb. */
export function Sheet({ open, onClose, title, description, children, footer, className }: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-iron/60 data-open:animate-in data-open:fade-in-0" />
        <Dialog.Content
          tabIndex={-1}
          onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn("fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] w-full max-w-page flex-col rounded-t-2xl bg-mat outline-none data-open:animate-in data-open:slide-in-from-bottom data-open:duration-200", className)}
        >
          <div className="flex items-start justify-between gap-3 px-edge pt-4 pb-2">
            <div>
              <Dialog.Title className="text-title">{title}</Dialog.Title>
              {description && <Dialog.Description className="text-iron-soft">{description}</Dialog.Description>}
            </div>
            <Dialog.Close asChild>
              <Button variant="plain" size="icon" aria-label="Close" className="-mt-2 -mr-2"><XIcon className="size-6" /></Button>
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-edge pb-4">{children}</div>
          {footer && <div className="border-t px-edge pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
