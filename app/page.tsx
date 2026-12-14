import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatIst } from "@/lib/datetime";
import { listPublishedEvents } from "@/lib/events";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-10">
      <div className="flex justify-center">
        <Logo height={104} />
      </div>
      <Suspense fallback={<p>Loading events…</p>}>
        <Events />
      </Suspense>
    </main>
  );
}

async function Events() {
  const { upcoming, past } = await listPublishedEvents();

  return (
    <>
      <section className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold">Upcoming events</h1>
        {upcoming.length === 0 ? (
          <p className="text-muted-foreground">No upcoming events right now.</p>
        ) : (
          <EventCards events={upcoming} />
        )}
      </section>
      {past.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Past events</h2>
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
  return events.map((event) => (
    <Link key={event.id} href={`/events/${event.id}`}>
      <Card className="hover:bg-muted">
        <CardHeader>
          <CardTitle>{event.title}</CardTitle>
          <CardDescription>
            {formatIst(event.startsAt)} · {event.venue}
          </CardDescription>
        </CardHeader>
      </Card>
    </Link>
  ));
}
