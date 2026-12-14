"use client";

import { useForm } from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import { useId, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Permission } from "@/lib/permissions";
import { type UserInput, userInputSchema } from "@/lib/user-schema";
import { deleteUser, saveUser } from "./actions";

const emptyUser: UserInput = {
  name: "",
  email: "",
  password: "",
  permissions: [],
  allEvents: false,
  eventIds: [],
};

function toggle<T>(list: T[], value: T, checked: boolean) {
  return checked ? [...list, value] : list.filter((item) => item !== value);
}

export function UserForm({
  id,
  defaultValues = emptyUser,
  choices,
}: {
  id?: string;
  defaultValues?: UserInput;
  choices: {
    permissions: { id: Permission; label: string }[];
    events: { id: string; label: string }[];
    allEvents: boolean;
  };
}) {
  const router = useRouter();
  // Pages stay in memory after navigating, so element ids must be unique.
  const formId = useId();
  const [deleting, startDelete] = useTransition();
  const form = useForm({
    defaultValues,
    validators: { onSubmit: userInputSchema },
    onSubmit: async ({ value }) => {
      const result = await saveUser(id ?? null, value);
      if (result.error) return void toast.error(result.error);
      toast.success(id ? "Changes saved" : "User created");
      // Do not keep the password in memory.
      if (id) form.reset({ ...value, password: "" });
      else form.reset();
      router.push("/admin/users");
    },
  });

  // The password is shown as typed: it has to be passed on to them.
  const fields = [
    { name: "name", label: "Name", type: "text" },
    { name: "email", label: "Email (they sign in with it)", type: "email" },
    {
      name: "password",
      label: id
        ? "New password (blank: keep the current one)"
        : "Starting password (share it with them)",
      type: "text",
    },
  ] as const;

  function remove(userId: string) {
    const sure = window.confirm(
      `Delete ${defaultValues.name}? They are signed out at once.`,
    );
    if (!sure) return;
    startDelete(async () => {
      try {
        const result = await deleteUser(userId);
        if (result.error) return void toast.error(result.error);
        toast.success("User deleted");
        router.push("/admin/users");
      } catch {
        toast.error("Could not delete the user. Please retry.");
      }
    });
  }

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
              return (
                <Field data-invalid={invalid}>
                  <FieldLabel htmlFor={`${formId}-${name}`}>{label}</FieldLabel>
                  <Input
                    id={`${formId}-${name}`}
                    type={type}
                    autoComplete="off"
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

        <form.Field name="permissions">
          {(field) => (
            <FieldSet>
              <FieldLegend>What they can do</FieldLegend>
              <FieldGroup data-slot="checkbox-group">
                {choices.permissions.map((permission) => (
                  <Field key={permission.id} orientation="horizontal">
                    <Checkbox
                      id={`${formId}-${permission.id}`}
                      checked={field.state.value.includes(permission.id)}
                      onCheckedChange={(checked) =>
                        field.handleChange(
                          toggle(field.state.value, permission.id, checked),
                        )
                      }
                    />
                    <FieldLabel htmlFor={`${formId}-${permission.id}`}>
                      {permission.label}
                    </FieldLabel>
                  </Field>
                ))}
              </FieldGroup>
            </FieldSet>
          )}
        </form.Field>

        <FieldSet>
          <FieldLegend>Events they can work on</FieldLegend>
          {choices.allEvents && (
            <form.Field name="allEvents">
              {(field) => (
                <Field orientation="horizontal">
                  <Checkbox
                    id={`${formId}-all`}
                    checked={field.state.value}
                    onCheckedChange={(checked) => field.handleChange(checked)}
                  />
                  <FieldLabel htmlFor={`${formId}-all`}>
                    Every event, including ones added later
                  </FieldLabel>
                </Field>
              )}
            </form.Field>
          )}
          <form.Subscribe selector={(state) => state.values.allEvents}>
            {(allEvents) =>
              !allEvents && (
                <form.Field name="eventIds">
                  {(field) => (
                    <FieldGroup data-slot="checkbox-group">
                      {choices.events.length === 0 && (
                        <p className="text-muted-foreground">No events yet.</p>
                      )}
                      {choices.events.map((event) => (
                        <Field key={event.id} orientation="horizontal">
                          <Checkbox
                            id={`${formId}-${event.id}`}
                            checked={field.state.value.includes(event.id)}
                            onCheckedChange={(checked) =>
                              field.handleChange(
                                toggle(field.state.value, event.id, checked),
                              )
                            }
                          />
                          <FieldLabel htmlFor={`${formId}-${event.id}`}>
                            {event.label}
                          </FieldLabel>
                        </Field>
                      ))}
                    </FieldGroup>
                  )}
                </form.Field>
              )
            }
          </form.Subscribe>
        </FieldSet>

        <div className="flex flex-wrap justify-between gap-2">
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button type="submit" size="lg" disabled={isSubmitting}>
                {isSubmitting ? "Saving…" : id ? "Save changes" : "Create user"}
              </Button>
            )}
          </form.Subscribe>
          {id && (
            <Button
              type="button"
              size="lg"
              variant="destructive"
              disabled={deleting}
              onClick={() => remove(id)}
            >
              Delete user
            </Button>
          )}
        </div>
      </FieldGroup>
    </form>
  );
}
