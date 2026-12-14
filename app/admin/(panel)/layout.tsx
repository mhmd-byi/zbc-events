import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { logout } from "../login/actions";

const links = [
  { href: "/admin/events", label: "Events" },
  { href: "/admin/dashboard", label: "Dashboard" },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <header className="flex items-center justify-between gap-4 border-b bg-card px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/admin/events">
            <Logo height={40} />
          </Link>
          <nav className="flex gap-4 text-sm font-medium">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="hover:text-primary"
              >
                {link.label}
              </Link>
            ))}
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
