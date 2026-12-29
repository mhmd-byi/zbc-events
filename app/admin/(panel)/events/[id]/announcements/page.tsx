import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { formatIst } from "@/lib/datetime";
import { getEvent } from "@/lib/events";
import { can } from "@/lib/permissions";
import { countAwaitingArrival } from "@/lib/registrations";
import { ReminderButton } from "../registrations/reminder-button";
import { Announcements } from "./announcements";
import { LinesSkeleton, Loading, TitleSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function AnnouncementsPage({
  params,
}: PageProps<"/admin/events/[id]/announcements">) {
  return (
    <Suspense fallback={
        <Loading label="Loading announcements">
          <TitleSkeleton back subtitle />
          <Skeleton className="h-28 w-full rounded-[0.875rem]" />
          <Skeleton className="h-11 w-36" />
          {[0, 1].map((i) => (
            <div key={i} className="glass rounded-[1.75rem] p-5">
              <LinesSkeleton lines={2} />
            </div>
          ))}
        </Loading>
      }>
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
        <BackLink href={`/admin/events/${event.id}`}>{event.title}</BackLink>
        <h1 className="text-large-title">Announcements</h1>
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
