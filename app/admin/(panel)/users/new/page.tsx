import Link from "next/link";
import { Suspense } from "react";
import { getAccessChoices } from "@/lib/users";
import { UserForm } from "../user-form";

export default function NewUserPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <Link
          href="/admin/users"
          className="text-sm text-primary hover:underline"
        >
          ← Users
        </Link>
        <h1 className="text-2xl font-semibold">New user</h1>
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
