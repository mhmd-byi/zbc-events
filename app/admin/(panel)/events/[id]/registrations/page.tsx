import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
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
import { Loading, TableSkeleton, TitleSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function RegistrationsPage({
  params,
}: PageProps<"/admin/events/[id]/registrations">) {
  return (
    <Suspense fallback={
        <Loading label="Loading registrations">
          <TitleSkeleton back subtitle />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-10 w-64 max-w-full rounded-[0.875rem]" />
            <Skeleton className="h-10 w-40 rounded-[0.875rem]" />
            <Skeleton className="ml-auto h-10 w-40" />
          </div>
          <TableSkeleton rows={6} columns={5} />
        </Loading>
      }>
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
  // before they were removed from it. Questions with the same wording share
  // a column: they are one question asked in different cases, such as the
  // sub-category that follows each category.
  const columns = new Map<string, string[]>();
  const addColumn = (id: string, label: string) => {
    const ids = columns.get(label) ?? [];
    if (!ids.includes(id)) columns.set(label, [...ids, id]);
  };
  for (const q of customQuestions(event.registrationForm)) addColumn(q.id, q.label);
  for (const { answers } of registrations) {
    for (const { questionId, question } of answers) {
      addColumn(questionId, question);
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
        <BackLink href={`/admin/events/${event.id}`}>{event.title}</BackLink>
        <h1 className="text-large-title">Registrations</h1>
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
          questions={Array.from(columns, ([label, ids]) => ({ ids, label }))}
          fileName={`${event.title} registrations`.replace(
            /[\\/:*?"<>|]+/g,
            " ",
          )}
        />
      )}
    </>
  );
}
