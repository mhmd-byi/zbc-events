import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { EventFacts } from "@/components/event-facts";
import { Logo } from "@/components/logo";
import { listPublishedEvents } from "@/lib/events";
import { EventCardSkeleton, Loading } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 pt-10 pb-20">
      <div className="flex justify-center">
        <Logo height={96} />
        <br />
        <h1 className="text-large-title">ZBC Indore</h1>
      </div>
      <Suspense
        fallback={
          <Loading label="Loading events" className="gap-4">
            <Skeleton className="h-9 w-64 max-w-full" />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </Loading>
        }
      >
        <Events />
      </Suspense>
    </main>
  );
}

async function Events() {
  const { upcoming, past } = await listPublishedEvents();

  return (
    <>
      <section className="flex flex-col gap-4">
        <h1 className="text-large-title">Upcoming events</h1>
        {upcoming.length === 0 ? (
          <p className="text-muted-foreground">No upcoming events right now.</p>
        ) : (
          <EventCards events={upcoming} />
        )}
      </section>
      {past.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-title">Past events</h2>
          <EventCards events={past} />
        </section>
      )}
    </>
  );
}

function EventCards({
  events,
}: {
  events: Awaited<ReturnType<typeof listPublishedEvents>>["upcoming"];
}) {
  return events.map((event) => {
    const summary = (
      <div className="flex flex-col gap-1.5">
        <h3 className="text-[1.0625rem] leading-snug font-semibold tracking-[-0.01em]">
          {event.title}
        </h3>
        <EventFacts
          startsAt={event.startsAt}
          venue={event.venue}
          fee={event.fee ? `₹${event.fee} per person` : null}
        />
      </div>
    );

    return (
      <Link
        key={event.id}
        href={`/events/${event.id}`}
        className="block rounded-[1.75rem] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {event.banner ? (
          // The banner shows through a pane of glass that carries the details.
          <div className="relative overflow-hidden rounded-[1.75rem] shadow-(--glass-shadow)">
            <Image
              src={`/banners/${event.banner}`}
              alt=""
              width={1600}
              height={900}
              unoptimized
              className="aspect-[4/3] w-full object-cover sm:aspect-[16/9]"
            />
            <div className="glass absolute inset-x-2 bottom-2 rounded-[1.25rem] px-4 py-3">
              {summary}
            </div>
          </div>
        ) : (
          <div className="glass rounded-[1.75rem] px-5 py-4">{summary}</div>
        )}
      </Link>
    );
  });
}
