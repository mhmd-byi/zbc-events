import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatIst } from "@/lib/datetime";
import type { RegistrationStatus } from "@/lib/registration-form";
import { getTicket } from "@/lib/tickets";
import { Payment } from "./payment";
import { TicketSkeleton } from "@/components/skeletons";

const states: Record<RegistrationStatus, { title: string; text: string }> = {
  confirmed: {
    title: "You're registered",
    text: "Show this code at the entrance.",
  },
  pending: {
    title: "Registration received",
    text: "The organizers still need to confirm your seat. Your QR code will appear on this page once they do.",
  },
  waitlist: {
    title: "You're on the waitlist",
    text: "If a seat frees up, it goes to the person who has waited longest. Your QR code will appear on this page then.",
  },
  cancelled: {
    title: "Registration cancelled",
    text: "Contact the organizers if this is a mistake.",
  },
};

export default function TicketPage({ params }: PageProps<"/tickets/[code]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 pt-8 pb-20">
      <Link href="/" className="self-center">
        <Logo height={72} />
        <br />
        <h1 className="text-large-title">ZBC Indore</h1>
      </Link>
      <Suspense fallback={<TicketSkeleton />}>
        {params.then(({ code }) => (
          <Ticket code={code} />
        ))}
      </Suspense>
    </main>
  );
}

async function Ticket({ code }: { code: string }) {
  const ticket = await getTicket(code);
  if (!ticket) notFound();

  const { event, status, checkedInAt, amountDue, paymentRef, sentScreenshot } =
    ticket;
  const feedbackOpen =
    !!checkedInAt &&
    status !== "cancelled" &&
    event.status === "published" &&
    event.feedbackOpen;
  const cancelled = event.status === "cancelled";
  // Without a UPI ID, say only that the organizers still need to confirm.
  const owes =
    !cancelled && status === "pending" && amountDue > 0 && !!event.upiId;
  let state = states[status];
  if (cancelled) {
    state = {
      title: "Event cancelled",
      text: amountDue
        ? "This event has been cancelled. If you have paid, contact the organizers for a refund."
        : "This event has been cancelled.",
    };
  } else if (owes) {
    state =
      sentScreenshot || paymentRef
        ? {
            title: "Payment being checked",
            text: "The organizers will confirm your seat once they find your payment. Your QR code will appear here then.",
          }
        : {
            title: "Pay to confirm your seat",
            text: "A seat is held for you. Pay by UPI, then send a screenshot of the payment below.",
          };
  }
  const qr =
    !cancelled && status === "confirmed"
      ? await QRCode.toDataURL(code, { width: 512, margin: 4 })
      : null;

  return (
    <>
      <Card>
        <CardContent className="flex flex-col items-center gap-4 text-center">
          <div className="flex flex-col gap-1">
            <h1 className="text-title">{state.title}</h1>
            <p className="text-muted-foreground">{state.text}</p>
          </div>
          {qr && (
            <Image
              src={qr}
              alt="QR code for your ticket"
              width={256}
              height={256}
              unoptimized
              className="rounded-2xl bg-white p-1.5"
            />
          )}
          {owes && (
            <Payment
              code={code}
              amount={amountDue}
              upiId={event.upiId}
              paymentQr={event.paymentQr}
              note={event.title}
              paymentRef={paymentRef}
              sentScreenshot={sentScreenshot}
            />
          )}
          <div>
            <p className="text-lg font-semibold">{ticket.name}</p>
            <p className="text-muted-foreground">ITS {ticket.its}</p>
          </div>
          <div>
            <p className="font-medium">{event.title}</p>
            <p className="text-muted-foreground">{formatIst(event.startsAt)}</p>
            <p className="text-muted-foreground">{event.venue}</p>
          </div>
          {checkedInAt && (
            <p className="font-medium">Checked in {formatIst(checkedInAt)}</p>
          )}
          {feedbackOpen &&
            (ticket.gaveFeedback ? (
              <p className="text-muted-foreground">
                Thank you for your feedback.
              </p>
            ) : (
              <Link
                href={`/tickets/${code}/feedback`}
                className={buttonVariants({ size: "lg" })}
              >
                Give feedback
              </Link>
            ))}
        </CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground">
        Bookmark this page or take a screenshot. You can also get it again from
        the{" "}
        <Link
          href={`/events/${event.id}`}
          className="text-primary hover:underline"
        >
          event page
        </Link>
        .
      </p>
    </>
  );
}
