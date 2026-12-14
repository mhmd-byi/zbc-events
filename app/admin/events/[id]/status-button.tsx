"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { EventStatus } from "@/lib/event-schema";
import { setEventStatus } from "../actions";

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
        if (published && !window.confirm("Cancel this event?")) return;
        startTransition(async () => {
          const result = await setEventStatus(
            id,
            published ? "cancelled" : "published",
          );
          if (result.error) return void toast.error(result.error);
          toast.success(published ? "Event cancelled" : "Event published");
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
