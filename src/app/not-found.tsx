import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-page flex-col justify-center gap-4 p-edge">
      <h1 className="text-title">There is nothing at this address</h1>
      <p>The link may be old or typed wrong.</p>
      <Button asChild size="big"><Link href="/">Open the app</Link></Button>
    </main>
  );
}
