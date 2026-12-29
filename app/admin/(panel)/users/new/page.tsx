import { BackLink } from "@/components/back-link";
import { Suspense } from "react";
import { getAccessChoices } from "@/lib/users";
import { UserForm } from "../user-form";

export default function NewUserPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <BackLink href="/admin/users">Users</BackLink>
        <h1 className="text-large-title">New user</h1>
      </div>
      <Suspense fallback={<p>Loading…</p>}>
        <NewUser />
      </Suspense>
    </>
  );
}

async function NewUser() {
  return <UserForm choices={await getAccessChoices()} />;
}
