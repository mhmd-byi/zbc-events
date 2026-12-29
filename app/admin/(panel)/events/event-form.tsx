"use client";

import { useForm } from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { RichTextEditor } from "@/components/rich-text-editor";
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
import { MAX_FILE_BYTES, shrinkImage } from "@/lib/files";
import { saveEvent, uploadAboutPicture } from "./actions";
import { UpiQrReader } from "./upi-qr-reader";

const fields = [
  { name: "title", label: "Title", type: "text" },
  {
    name: "description",
    label: "Short description (shown under the title)",
    type: "multiline",
  },
  {
    name: "about",
    label: "About the event (optional, for the full details)",
    type: "rich",
  },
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
  about: "",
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

  /** Stores a picture for the About text and returns its address. */
  async function uploadPicture(file: File) {
    try {
      const picture = await shrinkImage(file, 1600);
      if (picture.size > MAX_FILE_BYTES) {
        toast.error("Choose a picture up to 4 MB");
        return null;
      }
      const data = new FormData();
      data.set("picture", picture);
      const result = await uploadAboutPicture(id ?? null, data);
      if (result.error) toast.error(result.error);
      return result.src ?? null;
    } catch {
      toast.error("Could not upload the picture. Please retry.");
      return null;
    }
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
              if (type === "rich") {
                return (
                  <Field data-invalid={invalid}>
                    <FieldLabel id={`${formId}-${name}-label`}>{label}</FieldLabel>
                    <RichTextEditor
                      labelId={`${formId}-${name}-label`}
                      value={field.state.value as string}
                      onChange={(html) => field.handleChange(html)}
                      onUpload={uploadPicture}
                    />
                    <FieldError errors={field.state.meta.errors} />
                  </Field>
                );
              }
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
