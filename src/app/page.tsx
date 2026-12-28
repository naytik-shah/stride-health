import { redirect } from "next/navigation";
import { visitor } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function Home() {
  redirect((await visitor()) ? "/today" : "/welcome");
}
