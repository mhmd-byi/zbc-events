import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { logout } from "../login/actions";

/** The other sections, for those who may open them. */
async function AllowedLinks() {
  const user = await requireUser();
  const links = [
    {
      href: "/admin/dashboard",
      label: "Dashboard",
      show: can(user, "dashboard"),
    },
    {
      href: "/admin/default-form",
      label: "Default form",
      show: can(user, "defaultForm"),
    },
    { href: "/admin/users", label: "Users", show: can(user, "manageUsers") },
    // The main admin's password is set in .env.local.
    { href: "/admin/account", label: "Password", show: !user.isMain },
  ];

  return links
    .filter((link) => link.show)
    .map((link) => (
      <Link key={link.href} href={link.href} className="hover:text-primary">
        {link.label}
      </Link>
    ));
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <header className="flex items-center justify-between gap-4 border-b bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/admin/events">
            <Logo height={40} />
          </Link>
          <nav className="flex flex-wrap gap-4 text-sm font-medium">
            <Link href="/admin/events" className="hover:text-primary">
              Events
            </Link>
            <Suspense>
              <AllowedLinks />
            </Suspense>
          </nav>
        </div>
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
