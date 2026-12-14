import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { Card, CardContent } from "@/components/ui/card";
import { getTicket } from "@/lib/tickets";
import { FeedbackForm } from "./feedback-form";

export default function FeedbackPage({
  params,
}: PageProps<"/tickets/[code]/feedback">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <Link href="/" className="self-center">
        <Logo height={72} />
      </Link>
      <Suspense fallback={<p>Loading…</p>}>
        {params.then(({ code }) => (
          <Feedback code={code} />
        ))}
      </Suspense>
    </main>
  );
}

async function Feedback({ code }: { code: string }) {
  const ticket = await getTicket(code);
  if (!ticket) notFound();

  const { event } = ticket;
  const unavailable =
    !ticket.checkedInAt || ticket.status === "cancelled"
      ? "Feedback is for people who attended the event."
      : event.status !== "published" || !event.feedbackOpen
        ? "Feedback is not open for this event right now."
        : ticket.gaveFeedback
          ? "Thank you. Your feedback has been sent."
          : "";

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Feedback</h1>
        <p className="text-muted-foreground">{event.title}</p>
      </div>

      {unavailable ? (
        <p className="font-medium">{unavailable}</p>
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              {event.feedbackNames
                ? `The organizers will see your name (${ticket.name}) and ITS number with your answers.`
                : "Your answers are anonymous. Your name is not saved with them."}
            </p>
            <FeedbackForm
              code={code}
              definition={event.feedbackForm}
              named={event.feedbackNames}
            />
          </CardContent>
        </Card>
      )}

      <Link
        href={`/tickets/${code}`}
        className="self-center text-sm text-primary hover:underline"
      >
        Back to your ticket
      </Link>
    </>
  );
}
