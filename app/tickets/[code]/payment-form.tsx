"use client";

import { useForm } from "@tanstack/react-form";
import { useId } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { submitPaymentRef } from "./actions";

export function PaymentForm({ code }: { code: string }) {
  const id = useId();
  const form = useForm({
    defaultValues: { ref: "" },
    onSubmit: async ({ value }) => {
      try {
        const result = await submitPaymentRef(code, value.ref);
        if (result.error) return void toast.error(result.error);
        toast.success("Reference number sent to the organizers");
        form.reset();
      } catch {
        toast.error("Could not send it. Check your connection and retry.");
      }
    },
  });

  return (
    <form
      noValidate
      className="w-full text-left"
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit();
      }}
    >
      <FieldGroup>
        <form.Field name="ref">
          {(field) => (
            <Field>
              <FieldLabel htmlFor={id}>
                UPI reference number (UTR, 12 digits)
              </FieldLabel>
              <Input
                id={id}
                inputMode="numeric"
                autoComplete="off"
                maxLength={12}
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
            </Field>
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? "Sending…" : "I have paid"}
            </Button>
          )}
        </form.Subscribe>
      </FieldGroup>
    </form>
  );
}
