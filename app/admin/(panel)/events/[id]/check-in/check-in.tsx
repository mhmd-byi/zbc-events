"use client";

import { cn } from "cn";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { RegistrationStatus } from "@/lib/registration-form";
import type { CheckInResult } from "@/lib/registrations";
import { RegistrationStatusBadge } from "../registrations/registration-status";
import { checkInRegistration, scanTicket } from "./actions";
import { Scanner } from "./scanner";

export type Person = {
  id: string;
  name: string;
  its: string;
  phone: string;
  status: RegistrationStatus;
  /** Formatted, or "" when they have not arrived. */
  checkedInAt: string;
};

export function CheckIn({
  eventId,
  people,
}: {
  eventId: string;
  people: Person[];
}) {
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState("");
  const [ask, setAsk] = useState<{
    registrationId: string;
    message: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  function run(request: () => Promise<CheckInResult>) {
    startTransition(async () => {
      try {
        const result = await request();
        if (result.outcome === "ask") return setAsk(result);
        setAsk(null);
        if (result.outcome === "in") toast.success(result.message);
        else if (result.outcome === "already") toast.warning(result.message);
        else toast.error(result.message);
      } catch {
        toast.error("Could not check in. Check your connection and retry.");
      }
    });
  }

  const term = query.trim().toLowerCase();
  const matches =
    term.length < 2
      ? []
      : people
          .filter((person) =>
            [person.name, person.its, person.phone].some((value) =>
              value.toLowerCase().includes(term),
            ),
          )
          .slice(0, 20);

  return (
    <>
      <Button
        size="lg"
        variant={scanning ? "outline" : "default"}
        onClick={() => setScanning(!scanning)}
      >
        {scanning ? "Stop scanning" : "Scan tickets"}
      </Button>
      {scanning && (
        <Scanner
          onCode={(code) => run(() => scanTicket(eventId, code))}
          onFail={() => {
            setScanning(false);
            toast.error(
              "Could not open the camera. Allow camera access; on a phone the page must use HTTPS.",
            );
          }}
        />
      )}

      {ask && (
        <div role="alert" className="glass flex flex-col gap-3 rounded-[1.25rem] p-4">
          <p className="font-medium">{ask.message}</p>
          <div className="flex gap-2">
            <Button
              disabled={pending}
              onClick={() =>
                run(() =>
                  checkInRegistration(eventId, ask.registrationId, true),
                )
              }
            >
              Let them in
            </Button>
            <Button variant="outline" onClick={() => setAsk(null)}>
              Not now
            </Button>
          </div>
        </div>
      )}

      <Input
        type="search"
        aria-label="Find a person"
        placeholder="Or search by name, ITS or phone"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {term.length >= 2 && matches.length === 0 && (
        <p className="text-muted-foreground">
          No one matches. Add them as a walk-in.
        </p>
      )}
      <ul
        className={cn(
          "flex flex-col divide-y divide-foreground/[0.07]",
          matches.length > 0 && "glass rounded-[1.5rem] px-4",
        )}
      >
        {matches.map((person) => (
          <li
            key={person.id}
            className="flex items-center justify-between gap-3 py-3"
          >
            <div className="flex flex-col items-start gap-1">
              <p className="font-medium">{person.name}</p>
              <p className="text-sm text-muted-foreground">
                {person.its} · {person.phone}
              </p>
              <RegistrationStatusBadge status={person.status} />
            </div>
            {person.status === "cancelled" ? null : person.checkedInAt ? (
              <p className="text-right text-sm">
                Checked in
                <br />
                {person.checkedInAt}
              </p>
            ) : (
              <Button
                disabled={pending}
                onClick={() =>
                  run(() => checkInRegistration(eventId, person.id))
                }
              >
                Check in
              </Button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
