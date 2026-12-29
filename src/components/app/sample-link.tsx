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
    <div>
      <button
        type="button"
        disabled={busy}
        className="min-h-13 w-full text-center font-bold text-lift"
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
