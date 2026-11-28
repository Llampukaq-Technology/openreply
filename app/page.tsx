import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

// Commently is a Llampukaq sub-service, so there is no public landing page:
// the root sends signed-in users to the dashboard and everyone else to login.
// auth() validates the session against the database, so a stale cookie lands
// on /login instead of bouncing between the two.
export default async function Home() {
  const session = await auth();
  redirect(session?.user?.id ? "/dashboard" : "/login");
}
