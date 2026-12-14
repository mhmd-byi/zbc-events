import "server-only";
import { isValidObjectId, type InferSchemaType, type Types } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import { EventModel } from "@/lib/models/event";
import { emptyForm, type RegistrationForm } from "@/lib/registration-form";

type EventDoc = InferSchemaType<typeof EventModel.schema> & {
  _id: Types.ObjectId;
};

function toEvent(doc: EventDoc) {
  return {
    id: String(doc._id),
    title: doc.title,
    description: doc.description,
    venue: doc.venue,
    startsAt: doc.startsAt,
    endsAt: doc.endsAt,
    registrationForm:
      (doc.registrationForm as RegistrationForm | null | undefined) ??
      emptyForm(),
    status: doc.status,
  };
}

export async function listEvents() {
  await requireAdmin();
  await connectDb();
  const docs = await EventModel.find().sort({ startsAt: -1 }).lean<EventDoc[]>();
  return docs.map(toEvent);
}

export async function getEvent(id: string) {
  await requireAdmin();
  if (!isValidObjectId(id)) return null;
  await connectDb();
  const doc = await EventModel.findById(id).lean<EventDoc>();
  return doc ? toEvent(doc) : null;
}
