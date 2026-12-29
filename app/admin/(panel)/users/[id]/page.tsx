import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { Suspense } from "react";
import { getAccessChoices, getManageableUser } from "@/lib/users";
import { UserForm } from "../user-form";

export default function EditUserPage({
  params,
}: PageProps<"/admin/users/[id]">) {
  return (
    <Suspense fallback={<p>Loading user…</p>}>
      {params.then(({ id }) => (
        <EditUser id={id} />
      ))}
    </Suspense>
  );
}

async function EditUser({ id }: { id: string }) {
  const user = await getManageableUser(id);
  // Also where this page goes once the user has been deleted.
  if (!user) redirect("/admin/users");
  const { name, email, permissions, allEvents, eventIds } = user;

  return (
    <>
      <div className="flex flex-col gap-1">
        <BackLink href="/admin/users">Users</BackLink>
        <h1 className="text-large-title">{name}</h1>
      </div>
      <UserForm
        key={user.id}
        id={user.id}
        choices={await getAccessChoices()}
        defaultValues={{
          name,
          email,
          password: "",
          permissions,
          allEvents,
          eventIds,
        }}
      />
    </>
  );
}
