import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { logout } from "../login/actions";

export default function AdminEventsLayout({
  children,
}: LayoutProps<"/admin/events">) {
  return (
    <>
      <header className="flex items-center justify-between border-b bg-card px-4 py-3">
        <Link href="/admin/events">
          <Logo height={40} />
        </Link>
        <form action={logout}>
          <Button type="submit" variant="outline">
            Log out
          </Button>
        </form>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
        {children}
      </main>
    </>
  );
}
