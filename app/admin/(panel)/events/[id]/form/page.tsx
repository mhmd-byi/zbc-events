import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { getEvent } from "@/lib/events";
import { FormBuilder } from "./form-builder";
import { FormBuilderSkeleton, Loading, TitleSkeleton } from "@/components/skeletons";

export default function RegistrationFormPage({
  params,
}: PageProps<"/admin/events/[id]/form">) {
  return (
    <Suspense fallback={
        <Loading label="Loading the registration form">
          <TitleSkeleton back />
          <FormBuilderSkeleton />
        </Loading>
      }>
      {params.then(({ id }) => (
        <EditRegistrationForm id={id} />
      ))}
    </Suspense>
  );
}

async function EditRegistrationForm({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();
  await requirePermission("editEvents", event.id);

  return (
    <>
      <div className="flex flex-col gap-1">
        <BackLink href={`/admin/events/${event.id}`}>{event.title}</BackLink>
        <h1 className="text-large-title">Registration form</h1>
      </div>
      <FormBuilder
        key={event.id}
        eventId={event.id}
        defaultValues={event.registrationForm}
      />
    </>
  );
}
