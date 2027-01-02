import { cn } from "cn";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventFacts } from "@/components/event-facts";
import { Logo } from "@/components/logo";
import { Card, CardContent } from "@/components/ui/card";
import { formatIst } from "@/lib/datetime";
import { getPublicEvent } from "@/lib/events";
import { isAsked } from "@/lib/registration-form";
import { cleanAbout } from "@/lib/rich-text";
import { AboutSection } from "./about-section";
import { FindTicket } from "./find-ticket";
import { RegisterForm } from "./register-form";
import { EventPageSkeleton } from "@/components/skeletons";

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-8 pb-20">
      <Link href="/" className="self-center">
        <Logo height={72} />
        <br />
        <h1 className="text-large-title">ZBC Indore</h1>
      </Link>
      <Suspense fallback={<EventPageSkeleton />}>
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
  // Cleaned again here, so nothing unsafe reaches visitors even if it was stored.
  const about = cleanAbout(event.about);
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
          className="h-auto w-full rounded-[2rem]"
        />
      )}
      {/* Over a banner, the details sit on glass that overlaps its lower edge. */}
      <div
        className={cn(
          "glass flex flex-col gap-3 rounded-[1.75rem] p-5",
          event.banner && "relative mx-2 -mt-20 sm:mx-6",
        )}
      >
        <h1 className="text-large-title">{event.title}</h1>
        <EventFacts
          startsAt={event.startsAt}
          endsAt={event.endsAt}
          venue={event.venue}
          fee={
            event.fee
              ? `₹${event.fee} per person, paid by UPI after you register`
              : null
          }
        />
        {event.description && (
          <p className="max-w-prose leading-relaxed whitespace-pre-wrap">
            {event.description}
          </p>
        )}
      </div>

      {about && <AboutSection html={about} />}

      {event.announcements.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-title">Announcements</h2>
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
