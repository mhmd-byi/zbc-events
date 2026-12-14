import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { toIstInput } from "@/lib/datetime";
import { getEvent } from "@/lib/events";
import { EventForm } from "../event-form";
import { BannerField } from "./banner-field";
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold">Edit event</h1>
          <StatusBadge status={event.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          {event.status !== "draft" && (
            <Link
              href={`/events/${event.id}`}
              className={buttonVariants({ variant: "ghost" })}
            >
              View public page
            </Link>
          )}
          <Link
            href={`/admin/events/${event.id}/form`}
            className={buttonVariants({ variant: "outline" })}
          >
            Registration form
          </Link>
          <Link
            href={`/admin/events/${event.id}/announcements`}
            className={buttonVariants({ variant: "outline" })}
          >
            Announcements
          </Link>
          {event.status !== "draft" && (
            <Link
              href={`/admin/events/${event.id}/feedback`}
              className={buttonVariants({ variant: "outline" })}
            >
              Feedback
            </Link>
          )}
          <Link
            href={`/admin/events/${event.id}/registrations`}
            className={buttonVariants({ variant: "outline" })}
          >
            Registrations
          </Link>
          {event.status === "published" && (
            <Link
              href={`/admin/events/${event.id}/check-in`}
              className={buttonVariants({ variant: "outline" })}
            >
              Check-in
            </Link>
          )}
          <StatusButton id={event.id} status={event.status} />
        </div>
      </div>
      <BannerField eventId={event.id} banner={event.banner} />
      <EventForm
        key={event.id}
        id={event.id}
        defaultValues={{
          title: event.title,
          description: event.description,
          venue: event.venue,
          startsAt: toIstInput(event.startsAt),
          endsAt: event.endsAt ? toIstInput(event.endsAt) : "",
          capacity: event.capacity?.toString() ?? "",
          closesAt: event.registrationClosesAt
            ? toIstInput(event.registrationClosesAt)
            : "",
          requiresApproval: event.requiresApproval,
          fee: event.fee?.toString() ?? "",
          upiId: event.upiId,
        }}
      />
    </>
  );
}
