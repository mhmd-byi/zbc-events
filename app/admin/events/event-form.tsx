"use client";

import { useForm } from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type EventInput, eventInputSchema } from "@/lib/event-schema";
import { saveEvent } from "./actions";

const fields = [
  { name: "title", label: "Title", type: "text" },
  { name: "description", label: "Description", type: "multiline" },
  { name: "venue", label: "Venue", type: "text" },
  { name: "startsAt", label: "Starts (India time)", type: "datetime-local" },
  { name: "endsAt", label: "Ends (optional)", type: "datetime-local" },
] as const;

const emptyEvent: EventInput = {
  title: "",
  description: "",
  venue: "",
  startsAt: "",
  endsAt: "",
};

export function EventForm({
  id,
  defaultValues = emptyEvent,
}: {
  id?: string;
  defaultValues?: EventInput;
}) {
  const router = useRouter();
  // Pages stay in memory after navigating, so element ids must be unique.
  const formId = useId();
  const [error, setError] = useState("");
  const form = useForm({
    defaultValues,
    validators: { onSubmit: eventInputSchema },
    onSubmit: async ({ value }) => {
      setError("");
      const result = await saveEvent(id ?? null, value);
      if (result.error) return setError(result.error);
      if (!id) form.reset();
      router.push("/admin/events");
    },
  });

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
    >
      <FieldGroup>
        {fields.map(({ name, label, type }) => (
          <form.Field key={name} name={name}>
            {(field) => {
              const invalid = field.state.meta.errors.length > 0;
              const props = {
                id: `${formId}-${name}`,
                value: field.state.value,
                onChange: (e: { target: { value: string } }) =>
                  field.handleChange(e.target.value),
                onBlur: field.handleBlur,
                "aria-invalid": invalid,
              };
              return (
                <Field data-invalid={invalid}>
                  <FieldLabel htmlFor={props.id}>{label}</FieldLabel>
                  {type === "multiline" ? (
                    <Textarea {...props} rows={5} />
                  ) : (
                    <Input {...props} type={type} />
                  )}
                  <FieldError errors={field.state.meta.errors} />
                </Field>
              );
            }}
          </form.Field>
        ))}
        <FieldError>{error}</FieldError>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button
              type="submit"
              size="lg"
              className="self-start"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Saving…" : id ? "Save changes" : "Save as draft"}
            </Button>
          )}
        </form.Subscribe>
      </FieldGroup>
    </form>
  );
}
