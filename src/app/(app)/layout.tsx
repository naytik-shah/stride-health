import { signOut } from "@/app/actions";
import { BottomNav } from "@/components/app/bottom-nav";
import { requireUser } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="mx-auto min-h-dvh max-w-page pb-[calc(var(--nav-height)+3.75rem+env(safe-area-inset-bottom))]">
      {user.isSample && (
        <form action={signOut.bind(null, "/welcome?new=1")} className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-iron px-5 text-on-colour">
          <span className="font-bold">Sample data</span>
          <button className="min-h-tap font-bold underline underline-offset-4">Create your own account</button>
        </form>
      )}
      {children}
      <BottomNav />
    </div>
  );
}
