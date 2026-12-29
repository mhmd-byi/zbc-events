"use client";

import { useForm } from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { lookupTicket } from "./actions";

export function FindTicket({
  eventId,
  contactLabel,
}: {
  eventId: string;
  /** What to ask for besides the ITS number: depends on what the form asks. */
  contactLabel: string;
}) {
  const id = useId();
  const fields = [
    { name: "its", label: "ITS number" },
    { name: "contact", label: contactLabel },
  ] as const;
  const router = useRouter();
  const form = useForm({
    defaultValues: { its: "", contact: "" },
    onSubmit: async ({ value }) => {
      try {
        const result = await lookupTicket(eventId, value);
        if ("error" in result) return void toast.error(result.error);
        form.reset();
        router.push(`/tickets/${result.ticket}`);
      } catch {
        toast.error("Could not look up your ticket. Please retry.");
      }
    },
  });

  return (
    <details className="glass rounded-[1.5rem] px-5 py-4">
      <summary className="cursor-pointer font-medium text-primary">
        Already registered? Get your ticket
      </summary>
      <form
        noValidate
        className="pt-4"
        onSubmit={(event) => {
          event.preventDefault();
          form.handleSubmit();
        }}
      >
        <FieldGroup>
          {fields.map(({ name, label }) => (
            <form.Field key={name} name={name}>
              {(field) => (
                <Field>
                  <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
                  <Input
                    id={`${id}-${name}`}
                    type="text"
                    autoComplete="off"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </Field>
              )}
            </form.Field>
          ))}
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button
                type="submit"
                variant="outline"
                className="self-start"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Looking…" : "Show my ticket"}
              </Button>
            )}
          </form.Subscribe>
        </FieldGroup>
      </form>
    </details>
  );
}
