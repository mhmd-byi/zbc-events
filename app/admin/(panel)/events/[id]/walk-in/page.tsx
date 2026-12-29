import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { Suspense } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/auth";
import { getEvent } from "@/lib/events";
import { WalkInForm } from "./walk-in-form";
import { FormSkeleton, Loading, TitleSkeleton } from "@/components/skeletons";

export default function WalkInPage({
  params,
}: PageProps<"/admin/events/[id]/walk-in">) {
  return (
    <Suspense fallback={
        <Loading label="Loading the walk-in form">
          <TitleSkeleton back subtitle />
          <div className="glass rounded-[1.75rem] p-5">
            <FormSkeleton fields={5} />
          </div>
        </Loading>
      }>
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
        <BackLink href={`/admin/events/${event.id}/check-in`}>Check-in</BackLink>
        <h1 className="text-large-title">Walk-in</h1>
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
