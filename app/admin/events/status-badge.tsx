import { Badge } from "@/components/ui/badge";
import type { EventStatus } from "@/lib/event-schema";

const styles = {
  draft: { label: "Draft", variant: "secondary" },
  published: { label: "Published", variant: "default" },
  cancelled: { label: "Cancelled", variant: "destructive" },
} as const;

export function StatusBadge({ status }: { status: EventStatus }) {
  const { label, variant } = styles[status];
  return <Badge variant={variant}>{label}</Badge>;
}
