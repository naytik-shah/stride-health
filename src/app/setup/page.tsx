import type { Metadata } from "next";
import { SetupForm } from "@/components/app/setup-form";
import { requireUser } from "@/lib/data";

export const metadata: Metadata = { title: "Set up" };
export const dynamic = "force-dynamic";

export default async function Setup() {
  await requireUser();
  return (
    <main className="mx-auto min-h-dvh max-w-page px-5 pt-6 pb-8">
      <h1 className="wide-title text-head">Your goals</h1>
      <p className="mt-1 mb-6 text-iron-soft">Fill what you know. You can change everything later in Settings.</p>
      <SetupForm />
    </main>
  );
}
