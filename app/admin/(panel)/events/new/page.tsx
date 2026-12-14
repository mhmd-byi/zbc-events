import { Suspense } from "react";
import { requirePermission } from "@/lib/auth";
import { EventForm } from "../event-form";

export default function NewEventPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">New event</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <NewEvent />
      </Suspense>
    </>
  );
}

async function NewEvent() {
  await requirePermission("createEvents");
  return <EventForm />;
}
