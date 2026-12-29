import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "./password-form";
import { FormSkeleton, Loading } from "@/components/skeletons";

export default function AccountPage() {
  return (
    <>
      <h1 className="text-large-title">Change password</h1>
      <Suspense fallback={
          <Loading label="Loading">
            <FormSkeleton fields={3} />
          </Loading>
        }>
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
