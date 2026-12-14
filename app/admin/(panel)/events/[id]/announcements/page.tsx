import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { formatIst } from "@/lib/datetime";
import { getEvent } from "@/lib/events";
import { can } from "@/lib/permissions";
import { countAwaitingArrival } from "@/lib/registrations";
import { ReminderButton } from "../registrations/reminder-button";
import { Announcements } from "./announcements";

export default function AnnouncementsPage({
  params,
}: PageProps<"/admin/events/[id]/announcements">) {
  return (
    <Suspense fallback={<p>Loading announcements…</p>}>
      {params.then(({ id }) => (
        <EventAnnouncements id={id} />
      ))}
    </Suspense>
  );
}

async function EventAnnouncements({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();
  const user = await requirePermission("messages", event.id);
  // The reminder button is on the registrations page. Those who cannot open
  // that page get it here.
  const remind =
    event.status === "published" &&
    !can(user, "viewRegistrations", event.id);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link
          href={`/admin/events/${event.id}`}
          className="text-sm text-primary hover:underline"
        >
          ← {event.title}
        </Link>
        <h1 className="text-2xl font-semibold">Announcements</h1>
        <p className="text-muted-foreground">
          Shown to everyone on the public event page. They are not emailed.
        </p>
      </div>

      {remind && (
        <ReminderButton
          eventId={event.id}
          count={await countAwaitingArrival(event.id)}
        />
      )}

      <Announcements
        eventId={event.id}
        items={event.announcements.map((a) => ({
          ...a,
          postedAt: formatIst(a.postedAt),
        }))}
      />
    </>
  );
}
