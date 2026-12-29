import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/app/logo";
import { SampleLink } from "@/components/app/sample-link";
import { SignInForm } from "@/components/app/sign-in-form";
import { APP } from "@/config/app";
import { missingSettings, visitor } from "@/lib/data";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Welcome" };
export const dynamic = "force-dynamic";

export default async function Welcome() {
  const missing = await missingSettings();
  if (missing.length) return <NotSetUpScreen missing={missing} />;
  if (await visitor()) redirect("/today");
  return (
    <main className="mx-auto flex min-h-dvh max-w-page flex-col bg-deep">
      <div className="px-5 pt-5 pb-8 text-on-colour">
        <Logo onDark />
        <h1 className="mt-6 text-[2.25rem] leading-[1.08] tracking-tight">“Teen set leg press, 15 reps, 40 kilo”</h1>
        <ul aria-label="What the app writes down" className="mt-6 grid grid-cols-3 gap-0.75">
          {[1, 2, 3].map((n) => (
            <li key={n} className={cn("rounded-corner py-3 text-center leading-tight text-iron", n === 3 ? "bg-now" : "bg-plate")}>
              <span className="block text-small">Set {n}</span><b className="block text-title">15 x 40</b>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-lift-wash">{APP.tagline}</p>
      </div>
      <div className="flex-1 rounded-t-[1.75rem] bg-floor px-5 pt-7 pb-8">
        <SignInForm />
        <SampleLink />
      </div>
    </main>
  );
}

function NotSetUpScreen({ missing }: { missing: string[] }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-page flex-col justify-center gap-3 p-5">
      <Logo className="mb-4" />
      <h1 className="wide-title text-head">{APP.name} is not set up yet</h1>
      <p>These settings are empty on this server:</p>
      <ul className="list-disc pl-5 font-bold break-all">{missing.map((m) => <li key={m}>{m}</li>)}</ul>
      <p>Add them, then restart the app. The steps are in README.md.</p>
    </main>
  );
}
