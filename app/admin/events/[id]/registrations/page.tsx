import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getEvent } from "@/lib/events";
import type { RegistrationStatus } from "@/lib/registration-form";
import { listRegistrations } from "@/lib/registrations";
import { RegistrationActions } from "./registration-actions";

const statuses = {
  confirmed: { label: "Confirmed", variant: "default" },
  pending: { label: "Needs approval", variant: "secondary" },
  waitlist: { label: "Waitlist", variant: "outline" },
  cancelled: { label: "Cancelled", variant: "destructive" },
} as const;

export default function RegistrationsPage({
  params,
}: PageProps<"/admin/events/[id]/registrations">) {
  return (
    <Suspense fallback={<p>Loading registrations…</p>}>
      {params.then(({ id }) => (
        <Registrations id={id} />
      ))}
    </Suspense>
  );
}

async function Registrations({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();

  const registrations = await listRegistrations(event.id);
  const count = (status: RegistrationStatus) =>
    registrations.filter((r) => r.status === status).length;

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link
          href={`/admin/events/${event.id}`}
          className="text-sm text-primary hover:underline"
        >
          ← {event.title}
        </Link>
        <h1 className="text-2xl font-semibold">Registrations</h1>
        <p className="text-muted-foreground">
          {count("confirmed")} confirmed · {count("pending")} need approval ·{" "}
          {count("waitlist")} on the waitlist ·{" "}
          {event.capacity === null ? "no seat limit" : `${event.capacity} seats`}
        </p>
      </div>

      {registrations.length === 0 ? (
        <p className="text-muted-foreground">No registrations yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>ITS</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {registrations.map((registration) => (
              <TableRow key={registration.id}>
                <TableCell className="whitespace-normal">
                  {registration.name}
                  {registration.answers.length > 0 && (
                    <details className="text-muted-foreground">
                      <summary className="cursor-pointer">Answers</summary>
                      <dl className="flex flex-col gap-1 pt-1">
                        {registration.answers.map((answer) => (
                          <div key={answer.questionId}>
                            <dt className="font-medium">{answer.question}</dt>
                            <dd className="whitespace-pre-wrap">
                              {answer.answer}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  )}
                </TableCell>
                <TableCell>{registration.its}</TableCell>
                <TableCell>
                  {registration.phone}
                  <br />
                  {registration.email}
                </TableCell>
                <TableCell>
                  <Badge variant={statuses[registration.status].variant}>
                    {statuses[registration.status].label}
                  </Badge>
                </TableCell>
                <TableCell>
                  <RegistrationActions
                    id={registration.id}
                    name={registration.name}
                    status={registration.status}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
