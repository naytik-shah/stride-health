"use client";

// SAMPLE ACCOUNT. To remove the feature: delete this file, its line in app/welcome/page.tsx,
// and the folder app/api/sample.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Notice } from "@/components/ui/notice";

export function SampleLink() {
  const [state, setState] = useState<"ready" | "busy" | string>("ready");
  const router = useRouter();
  const busy = state === "busy";
  return (
    <div className="mt-2 border-t pt-2">
      <button
        type="button"
        disabled={busy}
        className="min-h-tap w-full text-iron-soft underline underline-offset-4"
        onClick={async () => {
          setState("busy");
          try {
            const reply = await fetch("/api/sample", { method: "POST" });
            const body = await reply.json();
            if (reply.ok) return router.push("/today");
            setState(body.message);
          } catch {
            setState("Could not open the sample. Check your internet and try again.");
          }
        }}
      >
        {busy ? "Preparing two weeks of sample data" : "Explore with a sample account"}
      </button>
      {!busy && state !== "ready" && <Notice>{state}</Notice>}
    </div>
  );
}
