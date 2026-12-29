import * as React from "react";
import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Notice({ tone = "problem", children, className }: { tone?: "problem" | "good" | "flag"; children: React.ReactNode; className?: string }) {
  const Icon = tone === "good" ? CircleCheckIcon : CircleAlertIcon;
  return (
    <div
      role={tone === "problem" ? "alert" : "status"}
      className={cn("flex items-start gap-2 rounded-corner p-3.5 font-medium", { problem: "bg-flag-wash", good: "bg-food-wash", flag: "bg-flag-wash" }[tone], className)}
    >
      <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", { problem: "text-iron", good: "text-lift", flag: "text-iron" }[tone])} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
