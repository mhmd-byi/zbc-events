"use client";

import { useForm } from "@tanstack/react-form";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { imageTypes, MAX_FILE_BYTES, shrinkImage } from "@/lib/files";
import { submitPayment } from "./actions";

/** Where people send a screenshot of their payment, and the UTR if they like. */
export function PaymentForm({ code }: { code: string }) {
  const id = useId();
  const [screenshot, setScreenshot] = useState<File | null>(null);
  // A new key empties the file picker once the screenshot has been sent.
  const [round, setRound] = useState(0);
  const form = useForm({
    defaultValues: { ref: "" },
    onSubmit: async ({ value }) => {
      if (!screenshot) {
        return void toast.error("Attach a screenshot of the payment");
      }
      try {
        const image = await shrinkImage(screenshot);
        if (image.size > MAX_FILE_BYTES) {
          return void toast.error("Choose an image up to 4 MB");
        }
        const data = new FormData();
        data.set("screenshot", image);
        data.set("ref", value.ref);
        const result = await submitPayment(code, data);
        if (result.error) return void toast.error(result.error);
        toast.success("Screenshot sent to the organizers");
        form.reset();
        setScreenshot(null);
        setRound((current) => current + 1);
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
        <Field>
          <FieldLabel htmlFor={`${id}-screenshot`}>
            Screenshot of the payment
          </FieldLabel>
          <Input
            key={round}
            id={`${id}-screenshot`}
            type="file"
            accept={imageTypes.join(",")}
            onChange={(e) => setScreenshot(e.target.files?.[0] ?? null)}
          />
          <FieldDescription>
            The confirmation screen in your UPI app, showing the amount.
          </FieldDescription>
        </Field>
        <form.Field name="ref">
          {(field) => (
            <Field>
              <FieldLabel htmlFor={`${id}-ref`}>
                UPI reference number (UTR, optional)
              </FieldLabel>
              <Input
                id={`${id}-ref`}
                inputMode="numeric"
                autoComplete="off"
                maxLength={12}
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              <FieldDescription>
                12 digits, on the same screen. It helps the organizers find
                your payment.
              </FieldDescription>
            </Field>
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? "Sending…" : "Send screenshot"}
            </Button>
          )}
        </form.Subscribe>
      </FieldGroup>
    </form>
  );
}
