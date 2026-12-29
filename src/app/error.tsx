"use client";

import { Button } from "@/components/ui/button";

export default function ErrorScreen({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-page flex-col justify-center gap-4 p-5">
      <div className="rounded-corner-big bg-flag-wash p-inside">
      <h1 className="wide-title text-head">This screen did not open</h1>
      <p className="mt-2">Your saved data is safe. Check your internet, then try again.</p>
      </div>
      <Button size="big" onClick={() => { reset(); location.reload(); }}>Try again</Button>
      {/* A full page load on purpose: it also clears whatever went wrong. */}
      <a href="/today" className="py-3 text-center font-bold">Go to home page</a>
    </main>
  );
}
