import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/auth";
import { getEvent } from "@/lib/events";
import { WalkInForm } from "./walk-in-form";

export default function WalkInPage({
  params,
}: PageProps<"/admin/events/[id]/walk-in">) {
  return (
    <Suspense fallback={<p>Loading form…</p>}>
      {params.then(({ id }) => (
        <WalkIn id={id} />
      ))}
    </Suspense>
  );
}

async function WalkIn({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();
  await requirePermission("door", event.id);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link
          href={`/admin/events/${event.id}/check-in`}
          className="text-sm text-primary hover:underline"
        >
          ← Check-in
        </Link>
        <h1 className="text-2xl font-semibold">Walk-in</h1>
        <p className="text-muted-foreground">{event.title}</p>
      </div>

      {event.status === "published" ? (
        <Card>
          <CardContent className="flex flex-col gap-4">
            {event.fee && (
              <p className="font-medium">
                Collect ₹{event.fee} before you add them.
              </p>
            )}
            <WalkInForm
              eventId={event.id}
              definition={event.registrationForm}
            />
          </CardContent>
        </Card>
      ) : (
        <p className="text-muted-foreground">
          Walk-ins need a published event.
        </p>
      )}
    </>
  );
}
