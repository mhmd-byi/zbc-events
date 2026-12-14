import { notFound } from "next/navigation";
import { Suspense } from "react";
import { toIstInput } from "@/lib/datetime";
import { getEvent } from "@/lib/events";
import { EventForm } from "../event-form";
import { StatusBadge } from "../status-badge";
import { StatusButton } from "./status-button";

export default function EditEventPage({
  params,
}: PageProps<"/admin/events/[id]">) {
  return (
    <Suspense fallback={<p>Loading event…</p>}>
      {params.then(({ id }) => (
        <EditEvent id={id} />
      ))}
    </Suspense>
  );
}

async function EditEvent({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold">Edit event</h1>
          <StatusBadge status={event.status} />
        </div>
        <StatusButton id={event.id} status={event.status} />
      </div>
      <EventForm
        key={event.id}
        id={event.id}
        defaultValues={{
          title: event.title,
          description: event.description,
          venue: event.venue,
          startsAt: toIstInput(event.startsAt),
          endsAt: event.endsAt ? toIstInput(event.endsAt) : "",
        }}
      />
    </>
  );
}
