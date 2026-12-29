import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isValidObjectId } from "mongoose";
import { connection } from "next/server";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { getPublicEvent } from "@/lib/events";
import { EventModel } from "@/lib/models/event";
import { RegistrationModel } from "@/lib/models/registration";
import { clientIp, overLimit } from "@/lib/rate-limit";
import {
  type RegistrationStatus,
  standardFieldError,
} from "@/lib/registration-form";

// A ticket code is the registration's id followed by a signature, so codes
// cannot be guessed or made up and nothing extra has to be stored. It is signed
// with SESSION_SECRET: changing that secret changes every ticket code.
function sign(id: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return createHmac("sha256", secret)
    .update(`ticket:${id}`)
    .digest("hex")
    .slice(0, 32);
}

export function ticketCode(registrationId: string) {
  return registrationId + sign(registrationId);
}

/** The registration id a code belongs to, or null if it is not a real ticket. */
export function readTicketCode(code: string) {
  if (!/^[a-f0-9]{56}$/.test(code)) return null;
  const id = code.slice(0, 24);
  const genuine = timingSafeEqual(
    Buffer.from(code.slice(24)),
    Buffer.from(sign(id)),
  );
  return genuine ? id : null;
}

const lookupSchema = z.object({
  its: z.string().max(20),
  // A phone number or an email, whichever they gave when they registered.
  contact: z.string().max(200),
});

// The last ten digits, so +91 and spaces do not matter.
const phoneDigits = (phone: string) => phone.replace(/\D/g, "").slice(-10);

/** For visitors who want their ticket again. */
export async function findTicket(
  eventId: string,
  input: unknown,
): Promise<{ error: string } | { ticket: string }> {
  const none = { error: "No registration matches those details" };
  const parsed = lookupSchema.safeParse(input);
  if (!parsed.success || !isValidObjectId(eventId)) return none;
  const { its } = parsed.data;
  const contact = parsed.data.contact.trim();
  const isEmail = contact.includes("@");
  const problem =
    standardFieldError("its", its) ||
    standardFieldError(isEmail ? "email" : "phone", contact);
  if (problem) return { error: problem };
  // Limits guessing at other people's ITS and contact details.
  if (await overLimit(`lookup:${await clientIp()}`, 20, 15)) {
    return { error: "Too many attempts. Try again in 15 minutes." };
  }

  await connectDb();
  if (!(await EventModel.exists({ _id: eventId, status: "published" }))) {
    return none;
  }
  const registration = await RegistrationModel.findOne({
    eventId,
    its: its.trim(),
  }).lean();
  // Blank details never match: not everyone gives a phone number or an email.
  const matches = isEmail
    ? !!registration?.email && registration.email === contact.toLowerCase()
    : !!registration?.phone &&
      phoneDigits(registration.phone) === phoneDigits(contact);
  if (!registration || !matches) return none;
  return { ticket: ticketCode(String(registration._id)) };
}

/** What the ticket page shows. Anyone holding the code may see it. */
export async function getTicket(code: string) {
  await connection();
  const id = readTicketCode(code);
  if (!id) return null;
  await connectDb();
  const registration = await RegistrationModel.findById(id).lean();
  if (!registration) return null;
  const event = await getPublicEvent(String(registration.eventId));
  if (!event) return null;

  return {
    name: registration.name,
    its: registration.its,
    status: registration.status as RegistrationStatus,
    checkedInAt: registration.checkedInAt ?? null,
    amountDue: registration.amountDue ?? 0,
    paymentRef: registration.paymentRef ?? "",
    gaveFeedback: registration.gaveFeedback ?? false,
    event,
  };
}

// UPI calls this the UTR or reference number. It is always 12 digits.
const paymentRefSchema = z.string().trim().regex(/^\d{12}$/);

/** Records what a visitor says they paid. The organizer still has to check it. */
export async function savePaymentRef(
  code: string,
  input: unknown,
): Promise<{ error?: string }> {
  const id = readTicketCode(code);
  const ref = paymentRefSchema.safeParse(input);
  if (!ref.success) {
    return { error: "Enter the 12-digit UPI reference number (UTR)" };
  }
  const notWaiting = {
    error: "This registration is not waiting for a payment",
  };
  if (!id) return notWaiting;

  await connectDb();
  const updated = await RegistrationModel.findOneAndUpdate(
    { _id: id, status: "pending", amountDue: { $gt: 0 } },
    { paymentRef: ref.data },
  );
  return updated ? {} : notWaiting;
}
