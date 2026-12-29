import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { EventForm } from "../event-form";
import { FormSkeleton, Loading } from "@/components/skeletons";

export default function NewEventPage() {
  return (
    <>
      <h1 className="text-large-title">New event</h1>
      <Suspense fallback={
          <Loading label="Loading">
            <FormSkeleton fields={8} />
          </Loading>
        }>
        <NewEvent />
      </Suspense>
    </>
  );
}

async function NewEvent() {
  await requirePermission("createEvents");
  return <EventForm />;
}
