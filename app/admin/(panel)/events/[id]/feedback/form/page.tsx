import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { getEvent } from "@/lib/events";
import { FormBuilder } from "../../form/form-builder";

export default function FeedbackFormPage({
  params,
}: PageProps<"/admin/events/[id]/feedback/form">) {
  return (
    <Suspense fallback={<p>Loading form…</p>}>
      {params.then(({ id }) => (
        <EditFeedbackForm id={id} />
      ))}
    </Suspense>
  );
}

async function EditFeedbackForm({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();
  await requirePermission("editEvents", event.id);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link
          href={`/admin/events/${event.id}/feedback`}
          className="text-sm text-primary hover:underline"
        >
          ← Feedback
        </Link>
        <h1 className="text-2xl font-semibold">Feedback form</h1>
        <p className="text-muted-foreground">{event.title}</p>
      </div>
      <FormBuilder
        key={event.id}
        eventId={event.id}
        defaultValues={event.feedbackForm}
        kind="feedback"
      />
    </>
  );
}
