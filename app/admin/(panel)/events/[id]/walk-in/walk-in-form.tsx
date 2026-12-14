"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  RegistrationFormView,
  type RegistrationValues,
} from "@/components/registration-form-view";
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
    values: RegistrationValues;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  async function add(values: RegistrationValues, letIn: boolean) {
    try {
      const result = await addWalkIn(eventId, values, letIn);
      if ("full" in result) return setFull({ message: result.full, values });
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
        onSubmit={(values) => add(values, false)}
      />
      {full && (
        <div role="alert" className="flex flex-col gap-3 rounded-lg border p-4">
          <p className="font-medium">{full.message}</p>
          <div className="flex gap-2">
            <Button
              disabled={pending}
              onClick={() => startTransition(() => add(full.values, true))}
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
