import "server-only";
import { isValidObjectId, type InferSchemaType, type Types } from "mongoose";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import { EventModel } from "@/lib/models/event";
import { canSee } from "@/lib/permissions";
import {
  defaultFeedbackForm,
  readForm,
  type RegistrationForm,
} from "@/lib/registration-form";

type EventDoc = InferSchemaType<typeof EventModel.schema> & {
  _id: Types.ObjectId;
};

function toEvent(doc: EventDoc) {
  return {
    id: String(doc._id),
    title: doc.title,
    description: doc.description,
    about: doc.about ?? "",
    venue: doc.venue,
    startsAt: doc.startsAt,
    endsAt: doc.endsAt,
    capacity: doc.capacity ?? null,
    registrationClosesAt: doc.registrationClosesAt ?? null,
    requiresApproval: doc.requiresApproval ?? false,
    fee: doc.fee ?? null,
    upiId: doc.upiId ?? "",
    paymentQr: doc.paymentQr ?? "",
    banner: doc.banner ?? "",
    seatsTaken: doc.seatsTaken ?? 0,
    registrationForm: readForm(doc.registrationForm),
    // Newest first.
    announcements: (doc.announcements ?? [])
      .map((a) => ({
        id: String(a._id),
        message: a.message,
        postedAt: a.postedAt,
      }))
      .reverse(),
    feedbackForm:
      (doc.feedbackForm as RegistrationForm | null | undefined) ??
      defaultFeedbackForm(),
    feedbackOpen: doc.feedbackOpen ?? false,
    feedbackNames: doc.feedbackNames ?? false,
    status: doc.status,
  };
}

/** The events the signed-in person works on. */
export async function listEvents() {
  const user = await requireUser();
  await connectDb();
  const mine = user.allEvents ? {} : { _id: { $in: user.eventIds } };
  const docs = await EventModel.find(mine)
    .sort({ startsAt: -1 })
    .lean<EventDoc[]>();
  return docs.map(toEvent);
}

export async function getEvent(id: string) {
  const user = await requireUser();
  if (!isValidObjectId(id) || !canSee(user, id)) return null;
  await connectDb();
  const doc = await EventModel.findById(id).lean<EventDoc>();
  return doc ? toEvent(doc) : null;
}

// The functions below serve visitors, who are not signed in. Drafts are
// never returned. connection() keeps them out of the build's prerender.

export async function listPublishedEvents() {
  await connection();
  await connectDb();
  const docs = await EventModel.find({ status: "published" })
    .sort({ startsAt: 1 })
    .lean<EventDoc[]>();
  const events = docs.map(toEvent);
  const now = new Date();
  const isOver = (event: (typeof events)[number]) =>
    (event.endsAt ?? event.startsAt) < now;

  return {
    upcoming: events.filter((event) => !isOver(event)),
    past: events.filter(isOver).reverse(),
  };
}

export async function getPublicEvent(id: string) {
  await connection();
  if (!isValidObjectId(id)) return null;
  await connectDb();
  const doc = await EventModel.findOne({
    _id: id,
    status: { $ne: "draft" },
  }).lean<EventDoc>();
  if (!doc) return null;

  const event = toEvent(doc);
  return {
    ...event,
    closed: new Date() > (event.registrationClosesAt ?? event.startsAt),
    full: event.capacity !== null && event.seatsTaken >= event.capacity,
  };
}
