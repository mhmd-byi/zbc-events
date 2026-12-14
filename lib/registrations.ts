import "server-only";
import { isValidObjectId, type Types } from "mongoose";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { formatIst } from "@/lib/datetime";
import { connectDb } from "@/lib/db";
import { EventModel } from "@/lib/models/event";
import { RegistrationModel } from "@/lib/models/registration";
import { notify } from "@/lib/notifications";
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
import { ticketCode } from "@/lib/tickets";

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

type EventForm = { registrationForm?: unknown };

const formOf = (event: EventForm) =>
  (event.registrationForm as RegistrationForm | null) ?? emptyForm();

/** Checks a filled-in form. It comes from a browser, so nothing is trusted. */
function readSubmission(input: unknown, form: RegistrationForm) {
  const parsed = submissionSchema.safeParse(input);
  if (!parsed.success) return { error: "Some answers could not be read" };
  const values = parsed.data;

  for (const { name, label } of fixedFields) {
    const problem = fixedFieldError(name, values[name]);
    if (problem) return { error: `${label}: ${problem}` };
  }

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

  return {
    fields: {
      name: values.name.trim(),
      phone: values.phone.trim(),
      its: values.its.trim(),
      email: values.email.trim().toLowerCase(),
      answers,
    },
  };
}

const isDuplicate = (error: unknown) =>
  (error as { code?: number }).code === 11000;

/** Open to visitors. */
export async function registerForEvent(
  eventId: string,
  input: unknown,
): Promise<{ error: string } | { ticket: string }> {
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

  const submission = readSubmission(input, formOf(event));
  if (!submission.fields) return { error: submission.error };
  const { fields } = submission;

  // The unique index must exist before the very first insert relies on it.
  await RegistrationModel.init();
  await RegistrationModel.deleteOne({
    eventId,
    its: fields.its,
    status: "cancelled",
  });

  let id: Types.ObjectId;
  try {
    const created = await RegistrationModel.create({ ...fields, eventId });
    id = created._id;
  } catch (error) {
    if (!isDuplicate(error)) throw error;
    return { error: "This ITS number is already registered for this event" };
  }

  await fillSeats(eventId, id);
  notify("registered", [id]);
  return { ticket: ticketCode(String(id)) };
}

/** Registers someone at the door and checks them in. */
export async function registerWalkIn(
  eventId: string,
  input: unknown,
  letIn: boolean,
): Promise<{ error: string } | { full: string } | { name: string }> {
  await requireAdmin();
  if (!isValidObjectId(eventId)) return { error: "Event not found" };
  await connectDb();
  const event = await EventModel.findOne({
    _id: eventId,
    status: "published",
  }).lean();
  if (!event) return { error: "Walk-ins need a published event" };

  const submission = readSubmission(input, formOf(event));
  if (!submission.fields) return { error: submission.error };
  const { fields } = submission;
  const taken = {
    error:
      "This ITS number is already registered. Search for it on the check-in page.",
  };

  await RegistrationModel.init();
  const existing = await RegistrationModel.findOne({
    eventId,
    its: fields.its,
  }).lean();
  if (existing && existing.status !== "cancelled") return taken;

  const { capacity, seatsTaken } = event;
  if (!letIn && capacity != null && (seatsTaken ?? 0) >= capacity) {
    return { full: `All ${capacity} seats are taken.` };
  }
  if (existing) await RegistrationModel.deleteOne({ _id: existing._id });

  try {
    await RegistrationModel.create({
      ...fields,
      eventId,
      status: "confirmed",
      walkIn: true,
      checkedInAt: new Date(),
    });
  } catch (error) {
    if (!isDuplicate(error)) throw error;
    return taken;
  }
  await EventModel.updateOne({ _id: eventId }, { $inc: { seatsTaken: 1 } });
  return { name: fields.name };
}

export type CheckInResult =
  | { outcome: "in" | "already" | "refused"; message: string }
  | { outcome: "ask"; message: string; registrationId: string };

/**
 * Marks someone as arrived. Anyone not confirmed gets in only when letIn says
 * the organizer has decided so, even if that goes over the seat limit.
 */
export async function checkIn(
  eventId: string,
  registrationId: string,
  letIn = false,
): Promise<CheckInResult> {
  await requireAdmin();
  const unknown = {
    outcome: "refused" as const,
    message: "Not a ticket for this event",
  };
  if (!isValidObjectId(eventId) || !isValidObjectId(registrationId)) {
    return unknown;
  }

  await connectDb();
  const registration = await RegistrationModel.findOne({
    _id: registrationId,
    eventId,
  }).lean();
  if (!registration) return unknown;

  const { name, checkedInAt } = registration;
  const status = registration.status as RegistrationStatus;
  if (status === "cancelled") {
    return {
      outcome: "refused",
      message: `${name}'s registration was cancelled. Add them as a walk-in to let them in.`,
    };
  }
  if (checkedInAt) {
    return {
      outcome: "already",
      message: `${name} already checked in, ${formatIst(checkedInAt)}`,
    };
  }
  if (status !== "confirmed" && !letIn) {
    return {
      outcome: "ask",
      registrationId,
      message:
        status === "pending"
          ? `${name} is still waiting for approval.`
          : `${name} is on the waitlist and has no seat.`,
    };
  }

  // Only if nothing has changed since the read above.
  const updated = await RegistrationModel.findOneAndUpdate(
    { _id: registrationId, status, checkedInAt: null },
    { status: "confirmed", checkedInAt: new Date() },
  );
  if (!updated) {
    return {
      outcome: "refused",
      message: `${name}'s registration just changed. Try again.`,
    };
  }
  // Pending people already hold a seat. Waitlisted people do not.
  if (status === "waitlist") {
    await EventModel.updateOne({ _id: eventId }, { $inc: { seatsTaken: 1 } });
  }
  return { outcome: "in", message: `${name} is checked in` };
}

function releaseSeat(eventId: Id) {
  return EventModel.updateOne({ _id: eventId }, { $inc: { seatsTaken: -1 } });
}

/**
 * Gives free seats to the people who have waited longest. Every registration
 * starts on the waitlist and gets its seat here. Those who become confirmed are
 * emailed, except registering, who gets the registration email instead.
 */
export async function fillSeats(eventId: Id, registering?: Id) {
  const confirmed: Types.ObjectId[] = [];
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
    if (!event) break;

    const next = await RegistrationModel.findOneAndUpdate(
      { eventId, status: "waitlist" },
      { status: event.requiresApproval ? "pending" : "confirmed" },
      { sort: { createdAt: 1, _id: 1 } },
    );
    // Another request seated them first. Put the seat back and look again.
    if (!next) await releaseSeat(eventId);
    else if (!event.requiresApproval) confirmed.push(next._id);
  }
  notify(
    "confirmed",
    confirmed.filter((id) => String(id) !== String(registering)),
  );
}

/** Call after a registration that held a seat is cancelled. */
export async function freeSeat(eventId: Id) {
  await releaseSeat(eventId);
  await fillSeats(eventId);
}

export const noRegistrations = {
  confirmed: 0,
  pending: 0,
  waitlist: 0,
  cancelled: 0,
  checkedIn: 0,
};

/** How many registrations each event has in each status, keyed by event id. */
export async function countRegistrationsByEvent() {
  await requireAdmin();
  await connectDb();
  const groups = await RegistrationModel.aggregate<{
    _id: { eventId: Types.ObjectId; status: RegistrationStatus };
    count: number;
    checkedIn: number;
  }>([
    {
      $group: {
        _id: { eventId: "$eventId", status: "$status" },
        count: { $sum: 1 },
        checkedIn: {
          $sum: { $cond: [{ $gt: ["$checkedInAt", null] }, 1, 0] },
        },
      },
    },
  ]);

  const counts = new Map<string, typeof noRegistrations>();
  for (const { _id, count, checkedIn } of groups) {
    const key = String(_id.eventId);
    const entry = counts.get(key) ?? { ...noRegistrations };
    entry[_id.status] = count;
    if (_id.status !== "cancelled") entry.checkedIn += checkedIn;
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
    checkedInAt: doc.checkedInAt ?? null,
    walkIn: doc.walkIn ?? false,
    answers: doc.answers.map(({ questionId, question, answer }) => ({
      questionId: String(questionId),
      question: String(question),
      answer: [answer as string | string[]].flat().join(", "),
    })),
  }));
}
