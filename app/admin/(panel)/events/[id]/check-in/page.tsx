import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { formatIst } from "@/lib/datetime";
import { getEvent } from "@/lib/events";
import { listForDoor } from "@/lib/registrations";
import { CheckIn } from "./check-in";
import { Loading, TitleSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function CheckInPage({
  params,
}: PageProps<"/admin/events/[id]/check-in">) {
  return (
    <Suspense fallback={
        <Loading label="Loading check-in">
          <TitleSkeleton back subtitle />
          <Skeleton className="h-11 w-36" />
          <Skeleton className="h-11 w-full rounded-[0.875rem] md:h-10" />
          <div className="glass flex flex-col rounded-[1.5rem] px-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between gap-3 border-b border-foreground/[0.07] py-3 last:border-0">
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-6 w-20" />
                </div>
                <Skeleton className="h-8 w-24" />
              </div>
            ))}
          </div>
        </Loading>
      }>
      {params.then(({ id }) => (
        <Door id={id} />
      ))}
    </Suspense>
  );
}

async function Door({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();

  const registrations = await listForDoor(event.id);
  const active = registrations.filter((r) => r.status !== "cancelled");
  const arrived = active.filter((r) => r.checkedInAt);
  const expected = active.filter((r) => r.status === "confirmed").length;
  const walkIns = active.filter((r) => r.walkIn).length;

  return (
    <>
      <div className="flex flex-col gap-1">
        <BackLink href={`/admin/events/${event.id}`}>{event.title}</BackLink>
        <h1 className="text-large-title">Check-in</h1>
        <p className="text-muted-foreground">
          {arrived.length} of {expected} checked in · {walkIns} walk-ins
        </p>
      </div>

      {event.status === "published" && (
        <Link
          href={`/admin/events/${event.id}/walk-in`}
          className={buttonVariants({
            variant: "outline",
            className: "self-start",
          })}
        >
          Add walk-in
        </Link>
      )}

      <CheckIn
        eventId={event.id}
        people={registrations.map((r) => ({
          id: r.id,
          name: r.name,
          its: r.its,
          phone: r.phone,
          status: r.status,
          checkedInAt: r.checkedInAt ? formatIst(r.checkedInAt) : "",
        }))}
      />
    </>
  );
}
