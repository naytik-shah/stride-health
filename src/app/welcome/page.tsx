import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SampleLink } from "@/components/app/sample-link";
import { SignInForm } from "@/components/app/sign-in-form";
import { APP } from "@/config/app";
import { missingSettings, visitor } from "@/lib/data";

export const metadata: Metadata = { title: "Welcome" };
export const dynamic = "force-dynamic";

export default async function Welcome() {
  const missing = await missingSettings();
  if (missing.length) return <NotSetUpScreen missing={missing} />;
  if (await visitor()) redirect("/today");
  return (
    <main className="mx-auto min-h-dvh max-w-page bg-mat pb-8">
      <div className="bg-lift px-edge pt-5 pb-6 text-on-colour">
        <p className="font-bold">{APP.name}</p>
        <h1 className="mt-5 text-[2.1rem] leading-[1.05]">“Teen set leg press, 15 reps, 40 kilo”</h1>
        <ul aria-label="What the app writes down" className="mt-5 border-t border-on-colour/40">
          {[1, 2, 3].map((n) => (
            <li key={n} className="plate-number flex items-baseline gap-4 border-b border-on-colour/40 py-1 text-title">
              <span className="w-14 opacity-80">Set {n}</span><span className="w-20">15 reps</span><span>40 kg</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-balance">{APP.tagline}</p>
      </div>
      <div className="px-edge pt-5">
        <SignInForm />
        <SampleLink />
      </div>
    </main>
  );
}

function NotSetUpScreen({ missing }: { missing: string[] }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-page flex-col justify-center gap-3 bg-mat p-edge">
      <h1 className="text-title">{APP.name} is not set up yet</h1>
      <p>These settings are empty on this server:</p>
      <ul className="list-disc pl-5 font-semibold break-all">{missing.map((m) => <li key={m}>{m}</li>)}</ul>
      <p>Add them, then restart the app. The steps are in README.md.</p>
    </main>
  );
}
