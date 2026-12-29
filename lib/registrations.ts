import "server-only";
import { isValidObjectId, type Types } from "mongoose";
import { z } from "zod";
import { allowed, requirePermission } from "@/lib/auth";
import { formatIst } from "@/lib/datetime";
import { connectDb } from "@/lib/db";
import { MAX_TOTAL_BYTES } from "@/lib/files";
import { EventModel } from "@/lib/models/event";
import { RegistrationModel } from "@/lib/models/registration";
import { notify } from "@/lib/notifications";
import { clientIp, overLimit } from "@/lib/rate-limit";
import {
  allQuestions,
  answerError,
  answerText,
  otherKey,
  readForm,
  type RegistrationForm,
  type RegistrationStatus,
  standardFieldError,
  trapField,
  visibleQuestionIds,
} from "@/lib/registration-form";
import {
  deleteFiles,
  putFile,
  readUpload,
  type StoredFile,
} from "@/lib/storage";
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

const formOf = (event: EventForm) => readForm(event.registrationForm);

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Checks a filled-in form: the typed answers as JSON, plus any attached files.
 * It comes from a browser, so nothing is trusted.
 */
async function readSubmission(
  data: unknown,
  form: RegistrationForm,
  eventId: string,
) {
  const unreadable = "Some answers could not be read";
  if (!(data instanceof FormData)) return { error: unreadable };
  const parsed = submissionSchema.safeParse(
    parseJson(String(data.get("values"))),
  );
  if (!parsed.success) return { error: unreadable };
  const values = parsed.data;

  // What the form does not ask for stays blank.
  const standard = { name: "", phone: "", its: "", email: "" };
  for (const question of allQuestions(form)) {
    const name = question.standard;
    if (!name || question.off) continue;
    const problem = standardFieldError(name, values[name], question.required);
    if (problem) return { error: `${question.label}: ${problem}` };
    standard[name] = values[name].trim();
  }

  const visible = visibleQuestionIds(form, values.answers);
  const answers = [];
  const files: StoredFile[] = [];
  let totalBytes = 0;
  for (const question of allQuestions(form)) {
    if (question.standard || !visible.has(question.id)) continue;
    const answer = values.answers[question.id] ?? "";
    const typed = values.answers[otherKey(question.id)];
    const other = typeof typed === "string" ? typed : "";
    const problem = answerError(question, answer, other);
    if (problem) return { error: `${question.label}: ${problem}` };
    if (answer.length === 0) continue;

    if (question.type === "file") {
      const upload = await readUpload(data.get(`file:${question.id}`));
      if (!upload.bytes) {
        return { error: `${question.label}: ${upload.error}` };
      }
      totalBytes += upload.bytes.length;
      if (totalBytes > MAX_TOTAL_BYTES) {
        return { error: "The files are too large together" };
      }
      const key = `uploads/${eventId}/${upload.fileName}`;
      files.push({ key, bytes: upload.bytes, type: upload.type });
      answers.push({
        questionId: question.id,
        question: question.label,
        answer: upload.name,
        fileKey: key,
      });
      continue;
    }

    answers.push({
      questionId: question.id,
      question: question.label,
      answer: answerText(question, answer, other),
    });
  }

  return {
    fields: {
      name: standard.name || `ITS ${standard.its}`,
      phone: standard.phone,
      its: standard.its,
      email: standard.email.toLowerCase(),
      answers,
    },
    files,
  };
}

const isDuplicate = (error: unknown) =>
  (error as { code?: number }).code === 11000;

/** Saves the attached files. Returns false, keeping none, if that fails. */
async function storeFiles(files: StoredFile[]) {
  try {
    for (const file of files) await putFile(file);
    return true;
  } catch (error) {
    console.error(error);
    await deleteFiles(files.map((file) => file.key));
    return false;
  }
}

const uploadFailed = {
  error: "Your file could not be uploaded. Please try again.",
};

/** A cancelled registration makes way for a new one with the same ITS. */
async function removeCancelled(eventId: string, its: string) {
  const old = await RegistrationModel.findOneAndDelete({
    eventId,
    its,
    status: "cancelled",
  }).lean();
  if (old) {
    await deleteFiles([
      ...old.answers.map((answer) => answer.fileKey),
      old.paymentProof,
    ]);
  }
}

/** Open to visitors. */
export async function registerForEvent(
  eventId: string,
  input: unknown,
): Promise<{ error: string } | { ticket: string }> {
  if (!isValidObjectId(eventId)) return { error: "Event not found" };
  if (input instanceof FormData && input.get(trapField)) {
    return { error: "Could not register" };
  }
  // Generous, because many phones can share one internet address.
  if (await overLimit(`register:${await clientIp()}`, 30, 10)) {
    return { error: "Too many registrations. Try again in a few minutes." };
  }

  await connectDb();
  const event = await EventModel.findOne({
    _id: eventId,
    status: "published",
  }).lean();
  if (!event) return { error: "This event is not open for registration" };
  if (new Date() > (event.registrationClosesAt ?? event.startsAt)) {
    return { error: "Registration has closed" };
  }

  const submission = await readSubmission(input, formOf(event), eventId);
  if (!submission.fields) return { error: submission.error };
  const { fields, files } = submission;
  const taken = {
    error: "This ITS number is already registered for this event",
  };
  // Stops the form being used to flood one inbox with our emails.
  if (
    fields.email &&
    (await overLimit(`register-email:${fields.email}`, 10, 60))
  ) {
    return { error: "Too many registrations with this email. Try later." };
  }

  // The unique index must exist before the very first insert relies on it.
  await RegistrationModel.init();
  // Looked up first, so files are not stored for someone already registered.
  const registered = await RegistrationModel.exists({
    eventId,
    its: fields.its,
    status: { $ne: "cancelled" },
  });
  if (registered) return taken;
  if (!(await storeFiles(files))) return uploadFailed;
  await removeCancelled(eventId, fields.its);

  let id: Types.ObjectId;
  try {
    const created = await RegistrationModel.create({
      ...fields,
      eventId,
      amountDue: event.fee ?? 0,
    });
    id = created._id;
  } catch (error) {
    await deleteFiles(files.map((file) => file.key));
    if (!isDuplicate(error)) throw error;
    return taken;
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
  if (!(await allowed("door", eventId))) {
    return { error: "You don't have permission to do that" };
  }
  if (!isValidObjectId(eventId)) return { error: "Event not found" };
  await connectDb();
  const event = await EventModel.findOne({
    _id: eventId,
    status: "published",
  }).lean();
  if (!event) return { error: "Walk-ins need a published event" };

  const submission = await readSubmission(input, formOf(event), eventId);
  if (!submission.fields) return { error: submission.error };
  const { fields, files } = submission;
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
  if (!(await storeFiles(files))) return uploadFailed;
  await removeCancelled(eventId, fields.its);

  try {
    // The organizer collects any fee at the door.
    await RegistrationModel.create({
      ...fields,
      eventId,
      amountDue: event.fee ?? 0,
      status: "confirmed",
      walkIn: true,
      checkedInAt: new Date(),
    });
  } catch (error) {
    await deleteFiles(files.map((file) => file.key));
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
  if (!(await allowed("door", eventId))) {
    return { outcome: "refused", message: "You don't have permission" };
  }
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
    const fee = registration.amountDue ? `₹${registration.amountDue}` : "";
    const waiting = fee
      ? `${name}'s payment of ${fee} is not confirmed.`
      : `${name} is still waiting for approval.`;
    const unseated = `${name} is on the waitlist and has no seat.${fee && ` The fee is ${fee}.`}`;
    return {
      outcome: "ask",
      registrationId,
      message: status === "pending" ? waiting : unseated,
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
 * starts on the waitlist and gets its seat here. Those who owe a fee or need
 * approval become pending. Everyone seated is emailed if there is something for
 * them to know, except registering, who gets the registration email instead.
 */
export async function fillSeats(eventId: Id, registering?: Id) {
  const confirmed: Types.ObjectId[] = [];
  const toPay: Types.ObjectId[] = [];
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

    const next = await RegistrationModel.findOne({
      eventId,
      status: "waitlist",
    })
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    const status =
      event.requiresApproval || next?.amountDue ? "pending" : "confirmed";
    const seated =
      next &&
      (await RegistrationModel.findOneAndUpdate(
        { _id: next._id, status: "waitlist" },
        { status },
      ));
    // Another request seated them first. Put the seat back and look again.
    if (!seated) await releaseSeat(eventId);
    else if (status === "confirmed") confirmed.push(seated._id);
    else if (seated.amountDue) toPay.push(seated._id);
  }
  const others = (ids: Types.ObjectId[]) =>
    ids.filter((id) => String(id) !== String(registering));
  notify("confirmed", others(confirmed));
  notify("payment", others(toPay));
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
  await requirePermission("dashboard");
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

/** Only what is needed to check people in: no emails, answers or payments. */
export async function listForDoor(eventId: string) {
  await requirePermission("door", eventId);
  await connectDb();
  const docs = await RegistrationModel.find(
    { eventId },
    "name its phone status checkedInAt walkIn",
  )
    .sort({ createdAt: 1 })
    .lean();
  return docs.map((doc) => ({
    id: String(doc._id),
    name: doc.name,
    its: doc.its,
    phone: doc.phone,
    status: doc.status as RegistrationStatus,
    checkedInAt: doc.checkedInAt ?? null,
    walkIn: doc.walkIn ?? false,
  }));
}

/** Confirmed and not arrived yet: who a reminder would reach. */
export async function countAwaitingArrival(eventId: string) {
  await requirePermission("messages", eventId);
  await connectDb();
  return RegistrationModel.countDocuments({
    eventId,
    status: "confirmed",
    checkedInAt: null,
    email: { $ne: "" },
  });
}

export async function listRegistrations(eventId: string) {
  await requirePermission("viewRegistrations", eventId);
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
    amountDue: doc.amountDue ?? 0,
    paymentRef: doc.paymentRef ?? "",
    paymentProof: doc.paymentProof ?? "",
    answers: doc.answers.map(({ questionId, question, answer, fileKey }) => ({
      questionId: String(questionId),
      question: String(question),
      answer: [answer as string | string[]].flat().join(", "),
      fileKey: fileKey ? String(fileKey) : "",
    })),
  }));
}
