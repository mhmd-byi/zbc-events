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
import { requireUser } from "@/lib/auth";
import { formatIst } from "@/lib/datetime";
import { listEvents } from "@/lib/events";
import { can } from "@/lib/permissions";
import {
  countRegistrationsByEvent,
  noRegistrations,
} from "@/lib/registrations";
import { Loading, TableSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardPage() {
  return (
    <>
      <h1 className="text-large-title">Dashboard</h1>
      <Suspense fallback={
          <Loading label="Loading the numbers">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="glass flex flex-col gap-3 rounded-[1.25rem] p-4">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-8 w-12" />
                </div>
              ))}
            </div>
            <TableSkeleton rows={4} columns={5} />
          </Loading>
        }>
        <Overview />
      </Suspense>
    </>
  );
}

async function Overview() {
  const [user, events, counts] = await Promise.all([
    requireUser(),
    listEvents(),
    countRegistrationsByEvent(),
  ]);
  const published = events
    .filter((event) => event.status === "published")
    .map((event) => ({
      ...event,
      counts: counts.get(event.id) ?? noRegistrations,
    }));
  const total = (key: keyof typeof noRegistrations) =>
    published.reduce((sum, event) => sum + event.counts[key], 0);

  const stats = [
    { label: "Published events", value: published.length },
    { label: "Confirmed", value: total("confirmed") },
    { label: "Need approval", value: total("pending") },
    { label: "On the waitlist", value: total("waitlist") },
    { label: "Checked in", value: total("checkedIn") },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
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
              <TableHead className="text-right">Checked in</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {published.map((event) => (
              <TableRow key={event.id}>
                <TableCell className="whitespace-normal">
                  <Link
                    href={
                      can(user, "viewRegistrations", event.id)
                        ? `/admin/events/${event.id}/registrations`
                        : `/admin/events/${event.id}`
                    }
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
                <TableCell className="text-right tabular-nums">
                  {event.counts.checkedIn}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
