"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { RegistrationFormView } from "@/components/registration-form-view";
import type { RegistrationForm } from "@/lib/registration-form";
import { register } from "./actions";

export function RegisterForm({
  eventId,
  definition,
}: {
  eventId: string;
  definition: RegistrationForm;
}) {
  const router = useRouter();
  // A new key empties the form. This page stays in memory after the visitor
  // moves on, so it would otherwise still be filled in when they return.
  const [round, setRound] = useState(0);

  return (
    <RegistrationFormView
      key={round}
      definition={definition}
      onSubmit={async (submission) => {
        try {
          const result = await register(eventId, submission);
          if ("error" in result) return void toast.error(result.error);
          setRound((current) => current + 1);
          router.push(`/tickets/${result.ticket}`);
        } catch {
          toast.error("Could not register. Check your connection and retry.");
        }
      }}
    />
  );
}
