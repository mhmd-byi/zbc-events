import Link from "next/link";
import { Suspense } from "react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatIst } from "@/lib/datetime";
import { listEvents } from "@/lib/events";
import type { RegistrationStatus } from "@/lib/registration-form";
import { countRegistrationsByEvent } from "@/lib/registrations";

export default function DashboardPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <Suspense fallback={<p>Loading numbers…</p>}>
        <Overview />
      </Suspense>
    </>
  );
}

async function Overview() {
  const [events, counts] = await Promise.all([
    listEvents(),
    countRegistrationsByEvent(),
  ]);
  const published = events
    .filter((event) => event.status === "published")
    .map((event) => ({
      ...event,
      counts: counts.get(event.id) ?? {
        confirmed: 0,
        pending: 0,
        waitlist: 0,
        cancelled: 0,
      },
    }));
  const total = (status: RegistrationStatus) =>
    published.reduce((sum, event) => sum + event.counts[status], 0);

  const stats = [
    { label: "Published events", value: published.length },
    { label: "Confirmed", value: total("confirmed") },
    { label: "Need approval", value: total("pending") },
    { label: "On the waitlist", value: total("waitlist") },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} size="sm">
            <CardHeader>
              <CardDescription>{stat.label}</CardDescription>
              <CardTitle className="text-3xl font-semibold">
                {stat.value.toLocaleString("en-IN")}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {published.length === 0 ? (
        <p className="text-muted-foreground">No published events yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event</TableHead>
              <TableHead>Starts</TableHead>
              <TableHead className="text-right">Confirmed</TableHead>
              <TableHead className="text-right">Need approval</TableHead>
              <TableHead className="text-right">Waitlist</TableHead>
              <TableHead className="text-right">Seats filled</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {published.map((event) => (
              <TableRow key={event.id}>
                <TableCell className="whitespace-normal">
                  <Link
                    href={`/admin/events/${event.id}/registrations`}
                    className="font-medium text-primary hover:underline"
                  >
                    {event.title}
                  </Link>
                </TableCell>
                <TableCell>{formatIst(event.startsAt)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {event.counts.confirmed}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {event.counts.pending}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {event.counts.waitlist}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {event.capacity === null
                    ? "No limit"
                    : `${event.counts.confirmed + event.counts.pending} of ${event.capacity}`}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
