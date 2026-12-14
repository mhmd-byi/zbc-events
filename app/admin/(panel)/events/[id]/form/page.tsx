import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { getEvent } from "@/lib/events";
import { FormBuilder } from "./form-builder";

export default function RegistrationFormPage({
  params,
}: PageProps<"/admin/events/[id]/form">) {
  return (
    <Suspense fallback={<p>Loading form…</p>}>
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
        <Link
          href={`/admin/events/${event.id}`}
          className="text-sm text-primary hover:underline"
        >
          ← {event.title}
        </Link>
        <h1 className="text-2xl font-semibold">Registration form</h1>
      </div>
      <FormBuilder
        key={event.id}
        eventId={event.id}
        defaultValues={event.registrationForm}
      />
    </>
  );
}
