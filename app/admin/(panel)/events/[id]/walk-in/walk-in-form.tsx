"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { RegistrationFormView } from "@/components/registration-form-view";
import { Button } from "@/components/ui/button";
import type { RegistrationForm } from "@/lib/registration-form";
import { addWalkIn } from "../check-in/actions";

export function WalkInForm({
  eventId,
  definition,
}: {
  eventId: string;
  definition: RegistrationForm;
}) {
  // A new key empties the form, ready for the next person.
  const [round, setRound] = useState(0);
  const [full, setFull] = useState<{
    message: string;
    submission: FormData;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  async function add(submission: FormData, letIn: boolean) {
    try {
      const result = await addWalkIn(eventId, submission, letIn);
      if ("full" in result) {
        return setFull({ message: result.full, submission });
      }
      if ("error" in result) return void toast.error(result.error);
      toast.success(`${result.name} is registered and checked in`);
      setFull(null);
      setRound((current) => current + 1);
    } catch {
      toast.error("Could not add them. Check your connection and retry.");
    }
  }

  return (
    <>
      <RegistrationFormView
        key={round}
        definition={definition}
        submitLabel="Register and check in"
        onSubmit={(submission) => add(submission, false)}
      />
      {full && (
        <div role="alert" className="glass flex flex-col gap-3 rounded-[1.25rem] p-4">
          <p className="font-medium">{full.message}</p>
          <div className="flex gap-2">
            <Button
              disabled={pending}
              onClick={() => startTransition(() => add(full.submission, true))}
            >
              Let them in
            </Button>
            <Button variant="outline" onClick={() => setFull(null)}>
              Not now
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
