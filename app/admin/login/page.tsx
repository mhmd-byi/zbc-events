import { SiteHeader } from "@/components/site-header";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-6 px-4 py-10">
      <SiteHeader />
      <div className="glass flex w-full flex-col gap-5 rounded-[1.75rem] p-6">
        <h1 className="text-title">Admin sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
