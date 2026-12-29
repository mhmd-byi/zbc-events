import { Suspense } from "react";
import { getDefaultForm } from "@/lib/default-form";
import { FormBuilder } from "../events/[id]/form/form-builder";
import { FormBuilderSkeleton, Loading } from "@/components/skeletons";

export default function DefaultFormPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-large-title">Default form</h1>
        <p className="text-muted-foreground">
          New events start with a copy of this registration form. Changing it
          does not change events that already exist.
        </p>
      </div>
      <Suspense fallback={
          <Loading label="Loading the form">
            <FormBuilderSkeleton />
          </Loading>
        }>
        <DefaultForm />
      </Suspense>
    </>
  );
}

async function DefaultForm() {
  return <FormBuilder eventId={null} defaultValues={await getDefaultForm()} />;
}
