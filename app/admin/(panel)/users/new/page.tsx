import { BackLink } from "@/components/back-link";
import { Suspense } from "react";
import { getAccessChoices } from "@/lib/users";
import { UserForm } from "../user-form";
import { ChecksSkeleton, FormSkeleton, Loading } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function NewUserPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <BackLink href="/admin/users">Users</BackLink>
        <h1 className="text-large-title">New user</h1>
      </div>
      <Suspense fallback={
          <Loading label="Loading">
            <FormSkeleton fields={3} button={false} />
            <Skeleton className="h-5 w-36" />
            <ChecksSkeleton rows={6} />
            <Skeleton className="h-5 w-48" />
            <ChecksSkeleton rows={3} />
            <Skeleton className="h-11 w-36" />
          </Loading>
        }>
        <NewUser />
      </Suspense>
    </>
  );
}

async function NewUser() {
  return <UserForm choices={await getAccessChoices()} />;
}
