"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sendReminder } from "../../actions";
import { toastSendResult } from "../../toast-send-result";

export function ReminderButton({
  eventId,
  count,
}: {
  eventId: string;
  /** Confirmed people who have not checked in. */
  count: number;
}) {
  const [pending, startTransition] = useTransition();
  const people = count === 1 ? "1 person" : `${count} people`;

  return (
    <Button
      variant="outline"
      className="self-start"
      disabled={pending || count === 0}
      onClick={() => {
        if (!window.confirm(`Email a reminder to ${people}?`)) return;
        startTransition(async () => {
          try {
            const result = await sendReminder(eventId);
            if (result.error) return void toast.error(result.error);
            if (result.emailed) toastSendResult(result.emailed);
          } catch {
            toast.error("Could not send the reminder. Please retry.");
          }
        });
      }}
    >
      {pending ? "Sending…" : `Send reminder to ${people}`}
    </Button>
  );
}
