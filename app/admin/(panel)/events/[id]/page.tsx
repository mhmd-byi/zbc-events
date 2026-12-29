import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { formatIst, toIstInput } from "@/lib/datetime";
import { getEvent } from "@/lib/events";
import { can, type Permission } from "@/lib/permissions";
import { cleanAbout } from "@/lib/rich-text";
import { EventForm } from "../event-form";
import { BannerField } from "./banner-field";
import { StatusBadge } from "../status-badge";
import { StatusButton } from "./status-button";
import { FormSkeleton, Loading } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function EditEventPage({
  params,
}: PageProps<"/admin/events/[id]">) {
  return (
    <Suspense fallback={
        <Loading label="Loading the event">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-6 w-20" />
          </div>
          <div className="flex flex-wrap gap-2">
            {["w-36", "w-28", "w-32", "w-24", "w-28"].map((width, i) => (
              <Skeleton key={i} className={`h-10 ${width}`} />
            ))}
          </div>
          <FormSkeleton fields={8} />
        </Loading>
      }>
      {params.then(({ id }) => (
        <EditEvent id={id} />
      ))}
    </Suspense>
  );
}

async function EditEvent({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();

  const user = await requireUser();
  const may = (permission: Permission) => can(user, permission, event.id);
  const canEdit = may("editEvents");

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-large-title">
            {canEdit ? "Edit event" : event.title}
          </h1>
          <StatusBadge status={event.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          {event.status !== "draft" && (
            <Link
              href={`/events/${event.id}`}
              className={buttonVariants({ variant: "ghost" })}
            >
              View public page
            </Link>
          )}
          {canEdit && (
            <Link
              href={`/admin/events/${event.id}/form`}
              className={buttonVariants({ variant: "outline" })}
            >
              Registration form
            </Link>
          )}
          {may("messages") && (
            <Link
              href={`/admin/events/${event.id}/announcements`}
              className={buttonVariants({ variant: "outline" })}
            >
              Announcements
            </Link>
          )}
          {event.status !== "draft" &&
            (may("viewFeedback") || canEdit || may("messages")) && (
              <Link
                href={`/admin/events/${event.id}/feedback`}
                className={buttonVariants({ variant: "outline" })}
              >
                Feedback
              </Link>
            )}
          {may("viewRegistrations") && (
            <Link
              href={`/admin/events/${event.id}/registrations`}
              className={buttonVariants({ variant: "outline" })}
            >
              Registrations
            </Link>
          )}
          {event.status === "published" && may("door") && (
            <Link
              href={`/admin/events/${event.id}/check-in`}
              className={buttonVariants({ variant: "outline" })}
            >
              Check-in
            </Link>
          )}
          {may("publishEvents") && (
            <StatusButton id={event.id} status={event.status} />
          )}
        </div>
      </div>
      {canEdit ? (
        <>
          <BannerField eventId={event.id} banner={event.banner} />
          <EventForm
            key={event.id}
            id={event.id}
            paymentQr={event.paymentQr}
            defaultValues={{
              title: event.title,
              description: event.description,
              about: event.about,
              venue: event.venue,
              startsAt: toIstInput(event.startsAt),
              endsAt: event.endsAt ? toIstInput(event.endsAt) : "",
              capacity: event.capacity?.toString() ?? "",
              closesAt: event.registrationClosesAt
                ? toIstInput(event.registrationClosesAt)
                : "",
              requiresApproval: event.requiresApproval,
              fee: event.fee?.toString() ?? "",
              upiId: event.upiId,
            }}
          />
        </>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="font-medium">{formatIst(event.startsAt)}</p>
          <p>{event.venue}</p>
          <p className="whitespace-pre-wrap text-muted-foreground">
            {event.description}
          </p>
          {event.about && (
            <div
              className="rich-text mt-3"
              dangerouslySetInnerHTML={{ __html: cleanAbout(event.about) }}
            />
          )}
        </div>
      )}
    </>
  );
}
