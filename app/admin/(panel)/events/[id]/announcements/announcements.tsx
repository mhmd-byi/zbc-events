"use client";

import { useForm } from "@tanstack/react-form";
import { useId, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { deleteAnnouncement, postAnnouncement } from "../../actions";

export function Announcements({
  eventId,
  items,
}: {
  eventId: string;
  items: { id: string; message: string; postedAt: string }[];
}) {
  const id = useId();
  const [pending, startTransition] = useTransition();
  const form = useForm({
    defaultValues: { message: "" },
    onSubmit: async ({ value }) => {
      try {
        const result = await postAnnouncement(eventId, value.message);
        if (result.error) return void toast.error(result.error);
        toast.success("Announcement posted");
        form.reset();
      } catch {
        toast.error("Could not post the announcement. Please retry.");
      }
    },
  });

  function remove(announcementId: string) {
    if (!window.confirm("Delete this announcement?")) return;
    startTransition(async () => {
      try {
        const result = await deleteAnnouncement(eventId, announcementId);
        if (result.error) return void toast.error(result.error);
        toast.success("Announcement deleted");
      } catch {
        toast.error("Could not delete the announcement. Please retry.");
      }
    });
  }

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          form.handleSubmit();
        }}
      >
        <FieldGroup>
          <form.Field name="message">
            {(field) => (
              <Field>
                <FieldLabel htmlFor={id}>New announcement</FieldLabel>
                <Textarea
                  id={id}
                  rows={4}
                  maxLength={2000}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
              </Field>
            )}
          </form.Field>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button
                type="submit"
                className="self-start"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Posting…" : "Post to the event page"}
              </Button>
            )}
          </form.Subscribe>
        </FieldGroup>
      </form>

      {items.length === 0 ? (
        <p className="text-muted-foreground">No announcements yet.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 py-3"
            >
              <div>
                <p className="whitespace-pre-wrap">{item.message}</p>
                <p className="text-sm text-muted-foreground">{item.postedAt}</p>
              </div>
              <Button
                size="sm"
                variant="destructive"
                disabled={pending}
                onClick={() => remove(item.id)}
              >
                Delete
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
