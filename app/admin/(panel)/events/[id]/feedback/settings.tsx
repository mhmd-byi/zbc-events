"use client";

import { useId, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { toastSendResult } from "../../toast-send-result";
import { requestFeedback, setFeedbackSettings } from "./actions";

export function FeedbackSettings({
  eventId,
  open,
  names,
  canEdit,
  waiting,
}: {
  eventId: string;
  open: boolean;
  names: boolean;
  canEdit: boolean;
  /** Attended and not answered yet. null: may not email them. */
  waiting: number | null;
}) {
  const id = useId();
  const [pending, startTransition] = useTransition();
  const people = waiting === 1 ? "1 person" : `${waiting} people`;

  function save(feedbackOpen: boolean, feedbackNames: boolean) {
    startTransition(async () => {
      try {
        const settings = { feedbackOpen, feedbackNames };
        const result = await setFeedbackSettings(eventId, settings);
        if (result.error) return void toast.error(result.error);
        toast.success("Setting saved");
      } catch {
        toast.error("Could not save the setting. Please retry.");
      }
    });
  }

  function send() {
    if (!window.confirm(`Email the feedback link to ${people}?`)) return;
    startTransition(async () => {
      try {
        const result = await requestFeedback(eventId);
        if (result.error) return void toast.error(result.error);
        if (result.emailed) toastSendResult(result.emailed);
      } catch {
        toast.error("Could not send the emails. Please retry.");
      }
    });
  }

  return (
    <FieldGroup>
      {canEdit && (
        <>
          <Field orientation="horizontal">
            <Checkbox
              id={`${id}-open`}
              checked={open}
              disabled={pending}
              onCheckedChange={(checked) => save(checked, names)}
            />
            <FieldLabel htmlFor={`${id}-open`}>Accept feedback</FieldLabel>
          </Field>
          <Field>
            <Field orientation="horizontal">
              <Checkbox
                id={`${id}-names`}
                checked={names}
                disabled={pending}
                onCheckedChange={(checked) => save(open, checked)}
              />
              <FieldLabel htmlFor={`${id}-names`}>
                Record who wrote each answer
              </FieldLabel>
            </Field>
            <FieldDescription>
              People are told before they answer. Changing this affects only
              answers sent afterwards.
            </FieldDescription>
          </Field>
        </>
      )}
      {waiting !== null && (
        <Field>
          <Button
            className="self-start"
            disabled={pending || !open || waiting === 0}
            onClick={send}
          >
            Email the feedback link to {people}
          </Button>
          {!open && !canEdit && (
            <FieldDescription>
              Feedback is not being accepted for this event yet.
            </FieldDescription>
          )}
        </Field>
      )}
    </FieldGroup>
  );
}
