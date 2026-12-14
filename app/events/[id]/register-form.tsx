"use client";

import { useState } from "react";
import { toast } from "sonner";
import { RegistrationFormView } from "@/components/registration-form-view";
import { Button } from "@/components/ui/button";
import type {
  RegistrationForm,
  RegistrationStatus,
} from "@/lib/registration-form";
import { register } from "./actions";

const results: Record<RegistrationStatus, { title: string; text: string }> = {
  confirmed: { title: "You're registered", text: "Your seat is confirmed." },
  pending: {
    title: "Registration received",
    text: "The organizers still need to confirm your seat.",
  },
  waitlist: {
    title: "You're on the waitlist",
    text: "If a seat frees up, it goes to the person who has waited longest.",
  },
  cancelled: {
    title: "Registration cancelled",
    text: "Contact the organizers if this is a mistake.",
  },
};

export function RegisterForm({
  eventId,
  definition,
}: {
  eventId: string;
  definition: RegistrationForm;
}) {
  const [status, setStatus] = useState<RegistrationStatus | null>(null);

  if (status) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h2 className="text-lg font-semibold">{results[status].title}</h2>
        <p className="text-muted-foreground">{results[status].text}</p>
        <Button variant="outline" onClick={() => setStatus(null)}>
          Register someone else
        </Button>
      </div>
    );
  }

  return (
    <RegistrationFormView
      definition={definition}
      onSubmit={async (values) => {
        try {
          const result = await register(eventId, values);
          if ("error" in result) return void toast.error(result.error);
          setStatus(result.status);
        } catch {
          toast.error("Could not register. Check your connection and retry.");
        }
      }}
    />
  );
}
