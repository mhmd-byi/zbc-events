import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { allowed } from "@/lib/auth";
import { formatIst } from "@/lib/datetime";
import { listEvents } from "@/lib/events";
import { StatusBadge } from "./status-badge";
import { Loading, TableSkeleton } from "@/components/skeletons";

export default function EventsPage() {
  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-large-title">Events</h1>
        <Suspense>
          <NewEventLink />
        </Suspense>
      </div>
      <Suspense fallback={
          <Loading label="Loading events">
            <TableSkeleton rows={5} columns={4} />
          </Loading>
        }>
        <EventList />
      </Suspense>
    </>
  );
}

async function NewEventLink() {
  if (!(await allowed("createEvents"))) return null;

  return (
    <Link href="/admin/events/new" className={buttonVariants()}>
      New event
    </Link>
  );
}

async function EventList() {
  const events = await listEvents();
  if (events.length === 0) {
    return <p className="text-muted-foreground">No events yet.</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Title</TableHead>
          <TableHead>Starts</TableHead>
          <TableHead>Venue</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((event) => (
          <TableRow key={event.id}>
            <TableCell>
              <Link
                href={`/admin/events/${event.id}`}
                className="font-medium text-primary hover:underline"
              >
                {event.title}
              </Link>
            </TableCell>
            <TableCell>{formatIst(event.startsAt)}</TableCell>
            <TableCell>{event.venue}</TableCell>
            <TableCell>
              <StatusBadge status={event.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
