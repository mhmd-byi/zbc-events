import { toast } from "sonner";
import type { SendResult } from "@/lib/email";

/** Tells the organizer how many emails went out after sending to a group. */
export function toastSendResult({ sent, total, problem }: SendResult) {
  if (problem) toast.error(`Emailed ${sent} of ${total}. ${problem}`);
  else if (total > 0) {
    toast.success(`Emailed ${sent} ${sent === 1 ? "person" : "people"}`);
  }
}
