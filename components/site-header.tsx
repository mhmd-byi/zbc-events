import Link from "next/link";
import { Logo } from "@/components/logo";

/** The logo with the name under it, at the top of every attendee page. */
export function SiteHeader() {
  return (
    <header className="flex justify-center">
      <Link
        href="/"
        className="flex flex-col items-center gap-2 rounded-[1.5rem] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Logo height={72} />
        {/* Not a heading: each page has its own main heading. */}
        <p className="text-large-title">ZBC Indore</p>
      </Link>
    </header>
  );
}
