"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fromIstInput } from "@/lib/datetime";
import { connectDb } from "@/lib/db";
import { eventInputSchema } from "@/lib/event-schema";
import { EventModel } from "@/lib/models/event";
import {
  cleanForm,
  describeFormIssue,
  registrationFormSchema,
} from "@/lib/registration-form";

/** Creates an event when id is null, otherwise updates it. */
export async function saveEvent(id: string | null, input: unknown) {
  await requireAdmin();

  const parsed = eventInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (id !== null && !isValidObjectId(id)) return { error: "Event not found" };

  const { startsAt, endsAt, ...rest } = parsed.data;
  const data = {
    ...rest,
    startsAt: fromIstInput(startsAt),
    endsAt: endsAt ? fromIstInput(endsAt) : null,
  };

  await connectDb();
  if (id === null) {
    await EventModel.create(data);
  } else if (!(await EventModel.findByIdAndUpdate(id, data))) {
    return { error: "Event not found" };
  }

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
