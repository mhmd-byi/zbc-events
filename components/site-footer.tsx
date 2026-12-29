import { cacheLife } from "next/cache";

const zbcWebsite = "https://zbcindore.com";

/** The year in India, worked out at most once a day. */
async function thisYear() {
  "use cache";
  cacheLife("days");
  return new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

/** On every page, attendee and admin alike. */
export async function SiteFooter() {
  return (
    <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pt-6 pb-8 text-center text-[0.8125rem] text-muted-foreground">
      <p>© {await thisYear()} ZBC Indore. All rights reserved.</p>
      <a
        href={zbcWebsite}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-full font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        zbcindore.com
      </a>
    </footer>
  );
}
