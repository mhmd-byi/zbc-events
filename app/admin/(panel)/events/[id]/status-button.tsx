"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { EventStatus } from "@/lib/event-schema";
import { setEventStatus } from "../actions";
import { toastSendResult } from "../toast-send-result";

export function StatusButton({
  id,
  status,
}: {
  id: string;
  status: EventStatus;
}) {
  const [pending, startTransition] = useTransition();
  const published = status === "published";

  return (
    <Button
      variant={published ? "destructive" : "default"}
      disabled={pending}
      onClick={() => {
        const warning = "Cancel this event? Everyone registered will be emailed.";
        if (published && !window.confirm(warning)) return;
        startTransition(async () => {
          const result = await setEventStatus(
            id,
            published ? "cancelled" : "published",
          );
          if (result.error) return void toast.error(result.error);
          toast.success(published ? "Event cancelled" : "Event published");
          if (result.emailed) toastSendResult(result.emailed);
        });
      }}
    >
      {published
        ? "Cancel event"
        : status === "draft"
          ? "Publish"
          : "Publish again"}
    </Button>
  );
}
