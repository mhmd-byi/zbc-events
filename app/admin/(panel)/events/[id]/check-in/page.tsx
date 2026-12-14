import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { formatIst } from "@/lib/datetime";
import { getEvent } from "@/lib/events";
import { listRegistrations } from "@/lib/registrations";
import { CheckIn } from "./check-in";

export default function CheckInPage({
  params,
}: PageProps<"/admin/events/[id]/check-in">) {
  return (
    <Suspense fallback={<p>Loading check-in…</p>}>
      {params.then(({ id }) => (
        <Door id={id} />
      ))}
    </Suspense>
  );
}

async function Door({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();

  const registrations = await listRegistrations(event.id);
  const active = registrations.filter((r) => r.status !== "cancelled");
  const arrived = active.filter((r) => r.checkedInAt);
  const expected = active.filter((r) => r.status === "confirmed").length;
  const walkIns = active.filter((r) => r.walkIn).length;

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link
          href={`/admin/events/${event.id}`}
          className="text-sm text-primary hover:underline"
        >
          ← {event.title}
        </Link>
        <h1 className="text-2xl font-semibold">Check-in</h1>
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
