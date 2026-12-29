import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { getEvent } from "@/lib/events";
import { FormBuilder } from "../../form/form-builder";
import { FormBuilderSkeleton, Loading, TitleSkeleton } from "@/components/skeletons";

export default function FeedbackFormPage({
  params,
}: PageProps<"/admin/events/[id]/feedback/form">) {
  return (
    <Suspense fallback={
        <Loading label="Loading the feedback form">
          <TitleSkeleton back subtitle />
          <FormBuilderSkeleton />
        </Loading>
      }>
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
        <BackLink href={`/admin/events/${event.id}/feedback`}>Feedback</BackLink>
        <h1 className="text-large-title">Feedback form</h1>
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
