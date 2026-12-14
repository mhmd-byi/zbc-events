import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export default function AccountPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Change password</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Account />
      </Suspense>
    </>
  );
}

async function Account() {
  const user = await requireUser();
  if (user.isMain) {
    return (
      <p className="text-muted-foreground">
        The main admin password is set in .env.local.
      </p>
    );
  }
  return <PasswordForm />;
}
