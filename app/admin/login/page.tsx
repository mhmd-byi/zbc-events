import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-8 px-4 py-10">
      <Logo height={104} />
      <h1 className="text-xl font-semibold">Admin sign in</h1>
      <LoginForm />
    </main>
  );
}
