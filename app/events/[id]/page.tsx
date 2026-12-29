import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { Card, CardContent } from "@/components/ui/card";
import { formatIst } from "@/lib/datetime";
import { getPublicEvent } from "@/lib/events";
import { isAsked } from "@/lib/registration-form";
import { FindTicket } from "./find-ticket";
import { RegisterForm } from "./register-form";

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <Link href="/" className="self-center">
        <Logo height={72} />
      </Link>
      <Suspense fallback={<p>Loading event…</p>}>
        {params.then(({ id }) => (
          <EventDetails id={id} />
        ))}
      </Suspense>
    </main>
  );
}

async function EventDetails({ id }: { id: string }) {
  const event = await getPublicEvent(id);
  if (!event) notFound();

  const cancelled = event.status === "cancelled";
  // Tickets are found again by ITS number plus a phone number or an email.
  const phone = isAsked(event.registrationForm, "phone");
  const email = isAsked(event.registrationForm, "email");
  const contactLabel =
    phone && email
      ? "Phone number or email"
      : phone
        ? "Phone number"
        : email
          ? "Email"
          : null;

  return (
    <>
      {event.banner && (
        <Image
          src={`/banners/${event.banner}`}
          alt=""
          width={1600}
          height={900}
          unoptimized
          loading="eager"
          className="h-auto w-full rounded-xl"
        />
      )}
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{event.title}</h1>
        <p className="text-muted-foreground">
          {formatIst(event.startsAt)}
          {event.endsAt && ` to ${formatIst(event.endsAt)}`}
          {" · "}
          {event.venue}
        </p>
        {event.fee && (
          <p className="font-medium">
            Fee: ₹{event.fee} per person, paid by UPI after you register.
          </p>
        )}
        {event.description && (
          <p className="whitespace-pre-wrap">{event.description}</p>
        )}
      </div>

      {event.announcements.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Announcements</h2>
          {event.announcements.map((announcement) => (
            <Card key={announcement.id} size="sm">
              <CardContent className="flex flex-col gap-1">
                <p className="whitespace-pre-wrap">{announcement.message}</p>
                <p className="text-sm text-muted-foreground">
                  {formatIst(announcement.postedAt)}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      {cancelled ? (
        <p className="font-medium text-destructive">
          This event has been cancelled.
        </p>
      ) : event.closed ? (
        <p className="font-medium">Registration is closed.</p>
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-4">
            {event.full && (
              <p className="font-medium">
                This event is full. Register to join the waitlist.
              </p>
            )}
            <RegisterForm
              eventId={event.id}
              definition={event.registrationForm}
            />
          </CardContent>
        </Card>
      )}

      {!cancelled && contactLabel && (
        <FindTicket eventId={event.id} contactLabel={contactLabel} />
      )}
    </>
  );
}
