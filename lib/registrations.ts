import "server-only";
import { isValidObjectId, type Types } from "mongoose";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import { EventModel } from "@/lib/models/event";
import { RegistrationModel } from "@/lib/models/registration";
import {
  allQuestions,
  answerError,
  emptyForm,
  fixedFieldError,
  fixedFields,
  type RegistrationForm,
  type RegistrationStatus,
  visibleQuestionIds,
} from "@/lib/registration-form";

type Id = string | Types.ObjectId;

const submissionSchema = z.object({
  name: z.string().max(200),
  phone: z.string().max(30),
  its: z.string().max(20),
  email: z.string().max(200),
  answers: z.record(
    z.string(),
    z.union([z.string().max(5000), z.array(z.string().max(100)).max(50)]),
  ),
});

/** Open to visitors, so nothing in the input is trusted. */
export async function registerForEvent(
  eventId: string,
  input: unknown,
): Promise<{ error: string } | { status: RegistrationStatus }> {
  const parsed = submissionSchema.safeParse(input);
  if (!parsed.success) return { error: "Some answers could not be read" };
  const values = parsed.data;

  for (const { name, label } of fixedFields) {
    const problem = fixedFieldError(name, values[name]);
    if (problem) return { error: `${label}: ${problem}` };
  }

  if (!isValidObjectId(eventId)) return { error: "Event not found" };
  await connectDb();
  const event = await EventModel.findOne({
    _id: eventId,
    status: "published",
  }).lean();
  if (!event) return { error: "This event is not open for registration" };
  if (new Date() > (event.registrationClosesAt ?? event.startsAt)) {
    return { error: "Registration has closed" };
  }

  const form =
    (event.registrationForm as RegistrationForm | null) ?? emptyForm();
  const visible = visibleQuestionIds(form, values.answers);
  const answers = [];
  for (const question of allQuestions(form)) {
    if (!visible.has(question.id)) continue;
    const answer = values.answers[question.id] ?? "";
    const problem = answerError(question, answer);
    if (problem) return { error: `${question.label}: ${problem}` };
    if (answer.length === 0) continue;

    const text = (value: string) =>
      question.options.find((o) => o.id === value)?.label ?? value.trim();
    answers.push({
      questionId: question.id,
      question: question.label,
      answer: Array.isArray(answer) ? answer.map(text) : text(answer),
    });
  }

  const its = values.its.trim();
  // The unique index must exist before the very first insert relies on it.
  await RegistrationModel.init();
  await RegistrationModel.deleteOne({ eventId, its, status: "cancelled" });

  let id: Types.ObjectId;
  try {
    const created = await RegistrationModel.create({
      eventId,
      name: values.name.trim(),
      phone: values.phone.trim(),
      its,
      email: values.email.trim().toLowerCase(),
      answers,
    });
    id = created._id;
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    return { error: "This ITS number is already registered for this event" };
  }

  await fillSeats(eventId);
  const saved = await RegistrationModel.findById(id).lean();
  return { status: (saved?.status ?? "waitlist") as RegistrationStatus };
}

function releaseSeat(eventId: Id) {
  return EventModel.updateOne({ _id: eventId }, { $inc: { seatsTaken: -1 } });
}

/**
 * Gives free seats to the people who have waited longest. Every registration
 * starts on the waitlist and gets its seat here.
 */
export async function fillSeats(eventId: Id) {
  while (await RegistrationModel.exists({ eventId, status: "waitlist" })) {
    // Taking the seat and checking the limit is one database operation, so
    // simultaneous registrations cannot go over it.
    const event = await EventModel.findOneAndUpdate(
      {
        _id: eventId,
        $or: [
          { capacity: null },
          { $expr: { $lt: ["$seatsTaken", "$capacity"] } },
        ],
      },
      { $inc: { seatsTaken: 1 } },
    );
    if (!event) return;

    const next = await RegistrationModel.findOneAndUpdate(
      { eventId, status: "waitlist" },
      { status: event.requiresApproval ? "pending" : "confirmed" },
      { sort: { createdAt: 1, _id: 1 } },
    );
    // Another request seated them first. Put the seat back and look again.
    if (!next) await releaseSeat(eventId);
  }
}

/** Call after a registration that held a seat is cancelled. */
export async function freeSeat(eventId: Id) {
  await releaseSeat(eventId);
  await fillSeats(eventId);
}

/** How many registrations each event has in each status, keyed by event id. */
export async function countRegistrationsByEvent() {
  await requireAdmin();
  await connectDb();
  const groups = await RegistrationModel.aggregate<{
    _id: { eventId: Types.ObjectId; status: RegistrationStatus };
    count: number;
  }>([
    {
      $group: {
        _id: { eventId: "$eventId", status: "$status" },
        count: { $sum: 1 },
      },
    },
  ]);

  const counts = new Map<string, Record<RegistrationStatus, number>>();
  for (const { _id, count } of groups) {
    const key = String(_id.eventId);
    const entry = counts.get(key) ?? {
      confirmed: 0,
      pending: 0,
      waitlist: 0,
      cancelled: 0,
    };
    entry[_id.status] = count;
    counts.set(key, entry);
  }
  return counts;
}

export async function listRegistrations(eventId: string) {
  await requireAdmin();
  await connectDb();
  const docs = await RegistrationModel.find({ eventId })
    .sort({ createdAt: 1 })
    .lean();
  return docs.map((doc) => ({
    id: String(doc._id),
    name: doc.name,
    phone: doc.phone,
    its: doc.its,
    email: doc.email,
    status: doc.status as RegistrationStatus,
    createdAt: doc.createdAt,
    answers: doc.answers.map(({ questionId, question, answer }) => ({
      questionId: String(questionId),
      question: String(question),
      answer: [answer as string | string[]].flat().join(", "),
    })),
  }));
}
