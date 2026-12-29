import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Back to the page above, the way an iOS navigation bar does it. */
export function BackLink({
  href,
  children,
}: {
  href: ComponentProps<typeof Link>["href"];
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="-ml-1.5 flex w-fit items-center gap-0.5 rounded-full py-1 pr-2 text-[0.9375rem] font-medium text-primary outline-none hover:opacity-75 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ChevronLeftIcon className="size-5" aria-hidden="true" />
      {children}
    </Link>
  );
}
