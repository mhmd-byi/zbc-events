import { Badge } from "@/components/ui/badge";
import type { RegistrationStatus } from "@/lib/registration-form";

export const statuses = {
  confirmed: { label: "Confirmed", variant: "default" },
  pending: { label: "Needs approval", variant: "secondary" },
  waitlist: { label: "Waitlist", variant: "outline" },
  cancelled: { label: "Cancelled", variant: "destructive" },
} as const;

export function RegistrationStatusBadge({
  status,
}: {
  status: RegistrationStatus;
}) {
  return (
    <Badge variant={statuses[status].variant}>{statuses[status].label}</Badge>
  );
}
