import "server-only";
import type { Types } from "mongoose";
import { after } from "next/server";
import { formatIst } from "@/lib/datetime";
import { buildEmail, sendEmails } from "@/lib/email";
import { EventModel } from "@/lib/models/event";
import { RegistrationModel } from "@/lib/models/registration";
import { ticketCode } from "@/lib/tickets";

// What each email says, and whether it links to the person's ticket or to the
// public event page.
const templates = {
  confirmed: {
    subject: "Your seat is confirmed",
    text: "Your seat is confirmed. Show the QR code on your ticket at the entrance.",
    link: "ticket",
  },
  pending: {
    subject: "Registration received",
    text: "The organizers still need to confirm your seat. We will email you when they do.",
    link: "ticket",
  },
  waitlist: {
    subject: "You're on the waitlist",
    text: "The event is full. If a seat frees up, it goes to the person who has waited longest.",
    link: "ticket",
  },
  payment: {
    subject: "Pay to confirm your seat",
    text: "A seat is held for you. Pay by UPI, then send a screenshot of the payment from your ticket page. The organizers then confirm your seat.",
    link: "ticket",
  },
  cancelled: {
    subject: "Registration cancelled",
    text: "Your registration has been cancelled. Contact the organizers if this is a mistake.",
    link: "event",
  },
  rejected: {
    subject: "Registration not approved",
    text: "The organizers could not confirm a seat for you.",
    link: "event",
  },
  eventCancelled: {
    subject: "Event cancelled",
    text: "This event has been cancelled.",
    link: "event",
  },
  reminder: {
    subject: "Reminder",
    text: "This event is coming up. Show the QR code on your ticket at the entrance.",
    link: "ticket",
  },
  feedback: {
    subject: "Tell us how it went",
    text: "Thank you for coming. Please share your feedback, it takes a minute.",
    link: "feedback",
  },
} as const;

type Template = keyof typeof templates;

function compose(
  template: Template,
  registration: {
    _id: Types.ObjectId;
    name: string;
    email: string;
    amountDue?: number | null;
  },
  event: {
    _id: Types.ObjectId;
    title: string;
    venue: string;
    startsAt: Date;
  },
) {
  const { subject, text, link } = templates[template];
  const paragraphs: string[] = [text];
  const fee = registration.amountDue;
  if (fee && template === "payment") paragraphs.push(`Amount: ₹${fee}`);
  if (fee && template === "waitlist") {
    paragraphs.push(`Please do not pay the ₹${fee} fee yet.`);
  }
  if (fee && ["cancelled", "rejected", "eventCancelled"].includes(template)) {
    paragraphs.push("If you have paid, contact the organizers for a refund.");
  }
  const ticket = `/tickets/${ticketCode(String(registration._id))}`;
  const links = {
    ticket: { label: "Your ticket", path: ticket },
    feedback: { label: "Give feedback", path: `${ticket}/feedback` },
    event: { label: "Event page", path: `/events/${event._id}` },
  };
  return buildEmail(
    registration.email,
    `${subject}: ${event.title}`,
    [
      `Hello ${registration.name},`,
      ...paragraphs,
      `${event.title}\n${formatIst(event.startsAt)}\n${event.venue}`,
    ],
    links[link],
  );
}

/** The email for a new registration depends on where it ended up. */
function registeredTemplate(registration: {
  status: Template | string;
  amountDue?: number | null;
}) {
  const { status, amountDue } = registration;
  return status === "pending" && amountDue
    ? "payment"
    : (status as Template);
}

/**
 * Emails people of one event about their registration, after the response has
 * been sent.
 */
export function notify(
  kind: "registered" | "confirmed" | "payment" | "cancelled" | "rejected",
  registrationIds: (string | Types.ObjectId)[],
) {
  if (registrationIds.length === 0) return;
  after(async () => {
    const registrations = await RegistrationModel.find({
      _id: { $in: registrationIds },
    }).lean();
    const event = await EventModel.findById(registrations[0]?.eventId).lean();
    if (event?.status !== "published") return;

    await sendEmails(
      registrations
        .filter((registration) => registration.email)
        .map((registration) =>
          compose(
            kind === "registered" ? registeredTemplate(registration) : kind,
            registration,
            event,
          ),
        ),
    );
  });
}

/** Who each group email goes to: only those who gave an email address. */
const audiences = {
  reminder: {
    status: "confirmed" as const,
    checkedInAt: null,
    email: { $ne: "" },
  },
  eventCancelled: {
    status: { $ne: "cancelled" as const },
    email: { $ne: "" },
  },
  feedback: {
    status: { $ne: "cancelled" as const },
    checkedInAt: { $ne: null },
    gaveFeedback: { $ne: true },
    email: { $ne: "" },
  },
};

/** The caller checks that the organizer is signed in. */
export async function emailEveryone(
  kind: keyof typeof audiences,
  eventId: string,
) {
  const event = await EventModel.findById(eventId).lean();
  const registrations = event
    ? await RegistrationModel.find({ eventId, ...audiences[kind] }).lean()
    : [];

  return sendEmails(
    registrations.map((registration) => compose(kind, registration, event!)),
  );
}
