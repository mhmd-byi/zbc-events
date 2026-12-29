"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { RegistrationStatus } from "@/lib/registration-form";
import { approveRegistration, cancelRegistration } from "../../actions";

export function RegistrationActions({
  id,
  name,
  status,
  hasFee,
  sentPayment,
}: {
  id: string;
  name: string;
  status: RegistrationStatus;
  hasFee: boolean;
  /** They have sent a payment screenshot or reference number. */
  sentPayment: boolean;
}) {
  const [pending, startTransition] = useTransition();
  if (status === "cancelled") return null;

  function run(
    action: (id: string) => Promise<{ error?: string }>,
    done: string,
  ) {
    startTransition(async () => {
      const result = await action(id);
      if (result.error) return void toast.error(result.error);
      toast.success(done);
    });
  }

  const reject = status === "pending";

  return (
    <div className="flex justify-end gap-2">
      {status === "pending" && (
        <Button
          size="sm"
          disabled={pending}
          onClick={() => {
            const question = `${name} has not sent proof of payment. Confirm anyway?`;
            if (hasFee && !sentPayment && !window.confirm(question)) return;
            run(approveRegistration, "Registration confirmed");
          }}
        >
          {hasFee ? "Confirm payment" : "Approve"}
        </Button>
      )}
      <Button
        size="sm"
        variant="destructive"
        disabled={pending}
        onClick={() => {
          const verb = reject ? "Reject" : "Cancel";
          const question = `${verb} the registration for ${name}? They will be emailed.`;
          if (!window.confirm(question)) return;
          run(
            cancelRegistration,
            reject ? "Registration rejected" : "Registration cancelled",
          );
        }}
      >
        {reject ? "Reject" : "Cancel"}
      </Button>
    </div>
  );
}
