"use client";

import { toast } from "sonner";
import { RegistrationFormView } from "@/components/registration-form-view";
import type { RegistrationForm } from "@/lib/registration-form";
import { sendFeedback } from "../actions";

export function FeedbackForm({
  code,
  definition,
  named,
}: {
  code: string;
  definition: RegistrationForm;
  /** What the page told this person about their name. */
  named: boolean;
}) {
  return (
    <RegistrationFormView
      definition={definition}
      fixed={false}
      submitLabel="Send feedback"
      busyLabel="Sending…"
      onSubmit={async (data) => {
        data.set("named", named ? "yes" : "no");
        try {
          const result = await sendFeedback(code, data);
          if (result.error) return void toast.error(result.error);
          toast.success("Thank you for your feedback");
        } catch {
          toast.error("Could not send it. Check your connection and retry.");
        }
      }}
    />
  );
}
