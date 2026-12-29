"use client";

import { useForm } from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { UpiQrReader } from "./upi-qr-reader";

const fields = [
  { name: "title", label: "Title", type: "text" },
  { name: "description", label: "Description", type: "multiline" },
  { name: "venue", label: "Venue", type: "text" },
  { name: "startsAt", label: "Starts (India time)", type: "datetime-local" },
  { name: "endsAt", label: "Ends (optional)", type: "datetime-local" },
  { name: "capacity", label: "Seat limit (blank for none)", type: "number" },
  {
    name: "closesAt",
    label: "Registration closes (blank: when the event starts)",
    type: "datetime-local",
  },
  { name: "fee", label: "Fee per person in ₹ (blank: free)", type: "number" },
  {
    name: "upiId",
    label: "UPI ID that receives the fee (paid events only)",
    type: "text",
  },
] as const;

const emptyEvent: EventInput = {
  title: "",
  description: "",
  venue: "",
  startsAt: "",
  endsAt: "",
  capacity: "",
  closesAt: "",
  requiresApproval: false,
  fee: "",
  upiId: "",
};

export function EventForm({
  id,
  defaultValues = emptyEvent,
  paymentQr,
}: {
  id?: string;
  defaultValues?: EventInput;
  /** File name of the saved payment QR image, or "". */
  paymentQr?: string;
}) {
  const router = useRouter();
  // Pages stay in memory after navigating, so element ids must be unique.
  const formId = useId();
  const form = useForm({
    defaultValues,
    validators: { onSubmit: eventInputSchema },
    onSubmit: async ({ value }) => {
      const result = await saveEvent(id ?? null, value);
      if (result.error) return void toast.error(result.error);
      toast.success(id ? "Changes saved" : "Event saved as draft");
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
                  {name === "upiId" && (
                    <UpiQrReader
                      eventId={id}
                      image={paymentQr}
                      onFound={(upiId) => field.handleChange(upiId)}
                    />
                  )}
                </Field>
              );
            }}
          </form.Field>
        ))}
        <form.Field name="requiresApproval">
          {(field) => (
            <Field orientation="horizontal">
              <Checkbox
                id={`${formId}-approval`}
                checked={field.state.value}
                onCheckedChange={(checked) => field.handleChange(checked)}
              />
              <FieldLabel htmlFor={`${formId}-approval`}>
                I approve each registration myself
              </FieldLabel>
            </Field>
          )}
        </form.Field>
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
