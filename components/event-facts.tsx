import { BanknoteIcon, CalendarDaysIcon, MapPinIcon } from "lucide-react";
import { formatIst } from "@/lib/datetime";

/** When, where and what it costs, one line each. */
export function EventFacts({
  startsAt,
  endsAt = null,
  venue,
  fee,
}: {
  startsAt: Date;
  endsAt?: Date | null;
  venue: string;
  /** What to say about the fee, or null for a free event. */
  fee: string | null;
}) {
  const facts = [
    {
      icon: CalendarDaysIcon,
      text: endsAt
        ? `${formatIst(startsAt)} to ${formatIst(endsAt)}`
        : formatIst(startsAt),
    },
    { icon: MapPinIcon, text: venue },
    ...(fee ? [{ icon: BanknoteIcon, text: fee }] : []),
  ];

  return (
    <ul className="flex flex-col gap-1 text-[0.9375rem] text-muted-foreground">
      {facts.map(({ icon: Icon, text }, i) => (
        <li key={i} className="flex items-start gap-2">
          <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}
