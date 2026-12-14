"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fromIstInput } from "@/lib/datetime";
import { connectDb } from "@/lib/db";
import { eventInputSchema } from "@/lib/event-schema";
import { EventModel } from "@/lib/models/event";
import { RegistrationModel } from "@/lib/models/registration";
import {
  cleanForm,
  describeFormIssue,
  registrationFormSchema,
} from "@/lib/registration-form";
import { fillSeats, freeSeat } from "@/lib/registrations";

/** Creates an event when id is null, otherwise updates it. */
export async function saveEvent(id: string | null, input: unknown) {
  await requireAdmin();

  const parsed = eventInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (id !== null && !isValidObjectId(id)) return { error: "Event not found" };

  const { startsAt, endsAt, capacity, closesAt, ...rest } = parsed.data;
  const data = {
    ...rest,
    startsAt: fromIstInput(startsAt),
    endsAt: endsAt ? fromIstInput(endsAt) : null,
    capacity: capacity ? Number(capacity) : null,
    registrationClosesAt: closesAt ? fromIstInput(closesAt) : null,
  };

  await connectDb();
  if (id === null) {
    await EventModel.create(data);
  } else {
    if (!(await EventModel.findByIdAndUpdate(id, data))) {
      return { error: "Event not found" };
    }
    // A raised or removed seat limit lets people off the waitlist.
    await fillSeats(id);
  }

  revalidatePath("/admin/events", "layout");
  return {};
}

export async function approveRegistration(id: string) {
  await requireAdmin();
  if (!isValidObjectId(id)) return { error: "Registration not found" };

  await connectDb();
  const approved = await RegistrationModel.findOneAndUpdate(
    { _id: id, status: "pending" },
    { status: "confirmed" },
  );
  if (!approved) return { error: "This registration is no longer pending" };

  revalidatePath("/admin/events", "layout");
  return {};
}

export async function cancelRegistration(id: string) {
  await requireAdmin();
  if (!isValidObjectId(id)) return { error: "Registration not found" };

  await connectDb();
  // Returns the registration as it was before this change.
  const before = await RegistrationModel.findOneAndUpdate(
    { _id: id, status: { $ne: "cancelled" } },
    { status: "cancelled" },
  );
  if (!before) return { error: "Registration not found" };
  if (before.status !== "waitlist") await freeSeat(before.eventId);

  revalidatePath("/admin/events", "layout");
  return {};
}

export async function setEventStatus(id: string, status: unknown) {
  await requireAdmin();

  const next = z.enum(["published", "cancelled"]).parse(status);
  if (!isValidObjectId(id)) return { error: "Event not found" };

  await connectDb();
  if (!(await EventModel.findByIdAndUpdate(id, { status: next }))) {
    return { error: "Event not found" };
  }
  revalidatePath("/admin/events", "layout");
  return {};
}

export async function saveRegistrationForm(id: string, input: unknown) {
  await requireAdmin();

  const parsed = registrationFormSchema.safeParse(input);
  if (!parsed.success) {
    return { error: describeFormIssue(parsed.error.issues[0]) };
  }
  if (!isValidObjectId(id)) return { error: "Event not found" };

  await connectDb();
  const registrationForm = cleanForm(parsed.data);
  if (!(await EventModel.findByIdAndUpdate(id, { registrationForm }))) {
    return { error: "Event not found" };
  }
  revalidatePath("/admin/events", "layout");
  return {};
}
