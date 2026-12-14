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
} as const;

type Template = keyof typeof templates;

function compose(
  template: Template,
  registration: { _id: Types.ObjectId; name: string; email: string },
  event: {
    _id: Types.ObjectId;
    title: string;
    venue: string;
    startsAt: Date;
  },
) {
  const { subject, text, link } = templates[template];
  return buildEmail(
    registration.email,
    `${subject}: ${event.title}`,
    [
      `Hello ${registration.name},`,
      text,
      `${event.title}\n${formatIst(event.startsAt)}\n${event.venue}`,
    ],
    link === "ticket"
      ? {
          label: "Your ticket",
          path: `/tickets/${ticketCode(String(registration._id))}`,
        }
      : { label: "Event page", path: `/events/${event._id}` },
  );
}

/**
 * Emails people of one event about their registration, after the response has
 * been sent. "registered" picks the message from their status.
 */
export function notify(
  kind: "registered" | "confirmed" | "cancelled" | "rejected",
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
      registrations.map((registration) =>
        compose(
          kind === "registered" ? registration.status : kind,
          registration,
          event,
        ),
      ),
    );
  });
}

/**
 * A reminder goes to confirmed people who have not arrived, a cancellation to
 * everyone still registered. The caller checks that the organizer is signed in.
 */
export async function emailEveryone(
  kind: "reminder" | "eventCancelled",
  eventId: string,
) {
  const event = await EventModel.findById(eventId).lean();
  const registrations = event
    ? await RegistrationModel.find(
        kind === "reminder"
          ? { eventId, status: "confirmed", checkedInAt: null }
          : { eventId, status: { $ne: "cancelled" } },
      ).lean()
    : [];

  return sendEmails(
    registrations.map((registration) => compose(kind, registration, event!)),
  );
}
