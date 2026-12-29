import { LogOutIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { logout } from "../login/actions";
import { type NavLink, NavBar, NavLinks } from "./nav-bar";

const eventsLink: NavLink = {
  href: "/admin/events",
  label: "Events",
  icon: "events",
};

/** The sections this person may open. */
async function AllowedLinks() {
  const user = await requireUser();
  const links: (NavLink & { show: boolean })[] = [
    { ...eventsLink, show: true },
    {
      href: "/admin/dashboard",
      label: "Dashboard",
      icon: "dashboard",
      show: can(user, "dashboard"),
    },
    {
      href: "/admin/default-form",
      label: "Default form",
      icon: "defaultForm",
      show: can(user, "defaultForm"),
    },
    {
      href: "/admin/users",
      label: "Users",
      icon: "users",
      show: can(user, "manageUsers"),
    },
    // The main admin's password is set in .env.local.
    {
      href: "/admin/account",
      label: "Password",
      icon: "password",
      show: !user.isMain,
    },
  ];

  return (
    <NavBar links={links.filter((link) => link.show).map(({ show, ...link }) => link)} />
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      {/* A floating glass bar, as in iOS. */}
      <header className="sticky top-3 z-30 mx-auto mt-3 w-full max-w-5xl px-3">
        <div className="glass flex items-center gap-1 rounded-full p-1.5 pl-4">
          <Link
            href="/admin/events"
            className="mr-1 shrink-0 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:mr-3"
          >
            <Logo height={28} />
          </Link>
          <Suspense
            fallback={
              <>
                <NavLinks links={[eventsLink]} pathname="" />
                <Skeleton className="h-9 w-28 max-sm:w-9" />
                <Skeleton className="h-9 w-20 max-sm:w-9" />
              </>
            }
          >
            <AllowedLinks />
          </Suspense>
          <form action={logout} className="ml-auto shrink-0">
            <Button type="submit" variant="ghost" className="h-9 px-3">
              <LogOutIcon aria-hidden="true" />
              <span className="max-sm:sr-only">Log out</span>
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-8 pb-20">
        {children}
      </main>
    </>
  );
}
