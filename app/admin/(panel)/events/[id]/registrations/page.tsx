import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { formatIst } from "@/lib/datetime";
import { getEvent } from "@/lib/events";
import { can } from "@/lib/permissions";
import {
  customQuestions,
  type RegistrationStatus,
} from "@/lib/registration-form";
import { listRegistrations } from "@/lib/registrations";
import { RegistrationsTable } from "./registrations-table";
import { ReminderButton } from "./reminder-button";

export default function RegistrationsPage({
  params,
}: PageProps<"/admin/events/[id]/registrations">) {
  return (
    <Suspense fallback={<p>Loading registrations…</p>}>
      {params.then(({ id }) => (
        <Registrations id={id} />
      ))}
    </Suspense>
  );
}

async function Registrations({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();

  const registrations = await listRegistrations(event.id);
  const user = await requireUser();
  const count = (status: RegistrationStatus) =>
    registrations.filter((r) => r.status === status).length;

  // The form's current questions in order, then any that people answered
  // before they were removed from it.
  const questions = new Map(
    customQuestions(event.registrationForm).map((q) => [q.id, q.label]),
  );
  for (const { answers } of registrations) {
    for (const { questionId, question } of answers) {
      if (!questions.has(questionId)) questions.set(questionId, question);
    }
  }

  // A reference number used twice may be one payment claimed by two people.
  const uses = new Map<string, number>();
  for (const { paymentRef, status } of registrations) {
    if (paymentRef && status !== "cancelled") {
      uses.set(paymentRef, (uses.get(paymentRef) ?? 0) + 1);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link
          href={`/admin/events/${event.id}`}
          className="text-sm text-primary hover:underline"
        >
          ← {event.title}
        </Link>
        <h1 className="text-2xl font-semibold">Registrations</h1>
        <p className="text-muted-foreground">
          {count("confirmed")} confirmed · {count("pending")} need approval ·{" "}
          {count("waitlist")} on the waitlist ·{" "}
          {registrations.filter((r) => r.checkedInAt && r.status !== "cancelled").length}{" "}
          checked in ·{" "}
          {event.capacity === null ? "no seat limit" : `${event.capacity} seats`}
        </p>
      </div>

      {event.status === "published" && can(user, "messages", event.id) && (
        <ReminderButton
          eventId={event.id}
          count={
            registrations.filter(
              (r) => r.status === "confirmed" && !r.checkedInAt && r.email,
            ).length
          }
        />
      )}

      {registrations.length === 0 ? (
        <p className="text-muted-foreground">No registrations yet.</p>
      ) : (
        <RegistrationsTable
          canManage={can(user, "manageRegistrations", event.id)}
          rows={registrations.map(
            ({ createdAt, checkedInAt, ...registration }) => ({
              ...registration,
              registeredAt: formatIst(createdAt),
              checkedInAt: checkedInAt ? formatIst(checkedInAt) : "",
              sharedRef: (uses.get(registration.paymentRef) ?? 0) > 1,
            }),
          )}
          questions={Array.from(questions, ([id, label]) => ({ id, label }))}
          fileName={`${event.title} registrations`.replace(
            /[\\/:*?"<>|]+/g,
            " ",
          )}
        />
      )}
    </>
  );
}
