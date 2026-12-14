"use client";

import { useForm } from "@tanstack/react-form";
import { useId } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { passwordChangeSchema } from "@/lib/user-schema";
import { changePassword } from "./actions";

const fields = [
  {
    name: "current",
    label: "Current password",
    autoComplete: "current-password",
  },
  { name: "password", label: "New password", autoComplete: "new-password" },
  {
    name: "confirm",
    label: "New password again",
    autoComplete: "new-password",
  },
] as const;

export function PasswordForm() {
  const formId = useId();
  const form = useForm({
    defaultValues: { current: "", password: "", confirm: "" },
    validators: { onSubmit: passwordChangeSchema },
    onSubmit: async ({ value }) => {
      const result = await changePassword(value);
      if (result.error) return void toast.error(result.error);
      toast.success("Password changed");
      form.reset();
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
        {fields.map(({ name, label, autoComplete }) => (
          <form.Field key={name} name={name}>
            {(field) => {
              const invalid = field.state.meta.errors.length > 0;
              return (
                <Field data-invalid={invalid}>
                  <FieldLabel htmlFor={`${formId}-${name}`}>{label}</FieldLabel>
                  <Input
                    id={`${formId}-${name}`}
                    type="password"
                    autoComplete={autoComplete}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={invalid}
                  />
                  <FieldError errors={field.state.meta.errors} />
                </Field>
              );
            }}
          </form.Field>
        ))}
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button
              type="submit"
              size="lg"
              className="self-start"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Saving…" : "Change password"}
            </Button>
          )}
        </form.Subscribe>
      </FieldGroup>
    </form>
  );
}
