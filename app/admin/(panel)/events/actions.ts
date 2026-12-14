"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fromIstInput } from "@/lib/datetime";
import { connectDb } from "@/lib/db";
import type { SendResult } from "@/lib/email";
import { eventInputSchema } from "@/lib/event-schema";
import { imageTypes } from "@/lib/files";
import { EventModel } from "@/lib/models/event";
import { RegistrationModel } from "@/lib/models/registration";
import { emailEveryone, notify } from "@/lib/notifications";
import {
  cleanForm,
  describeFormIssue,
  registrationFormSchema,
} from "@/lib/registration-form";
import { fillSeats, freeSeat } from "@/lib/registrations";
import { deleteFiles, putFile, readUpload } from "@/lib/storage";

/** Creates an event when id is null, otherwise updates it. */
export async function saveEvent(id: string | null, input: unknown) {
  await requireAdmin();

  const parsed = eventInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (id !== null && !isValidObjectId(id)) return { error: "Event not found" };

  const { startsAt, endsAt, capacity, closesAt, fee, ...rest } = parsed.data;
  const data = {
    ...rest,
    startsAt: fromIstInput(startsAt),
    endsAt: endsAt ? fromIstInput(endsAt) : null,
    capacity: capacity ? Number(capacity) : null,
    fee: fee ? Number(fee) : null,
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

  revalidatePath("/admin", "layout");
  return {};
}

/** Replaces the banner with the given image, or removes it when data is null. */
export async function setBanner(id: string, data: FormData | null) {
  await requireAdmin();
  if (!isValidObjectId(id)) return { error: "Event not found" };

  let banner = "";
  if (data) {
    const upload = await readUpload(data.get("banner"), imageTypes);
    if (!upload.bytes) return { error: upload.error };
    banner = upload.fileName;
    try {
      await putFile({
        key: `banners/${banner}`,
        bytes: upload.bytes,
        type: upload.type,
      });
    } catch (error) {
      console.error(error);
      return { error: "Could not save the image. Check the R2 settings." };
    }
  }

  await connectDb();
  // Returns the event as it was before this change.
  const before = await EventModel.findByIdAndUpdate(id, { banner });
  if (!before) return { error: "Event not found" };
  if (before.banner) await deleteFiles([`banners/${before.banner}`]);

  revalidatePath("/admin", "layout");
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
  notify("confirmed", [id]);

  revalidatePath("/admin", "layout");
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
  notify(before.status === "pending" ? "rejected" : "cancelled", [id]);

  revalidatePath("/admin", "layout");
  return {};
}

export async function setEventStatus(
  id: string,
  status: unknown,
): Promise<{ error?: string; emailed?: SendResult }> {
  await requireAdmin();

  const next = z.enum(["published", "cancelled"]).parse(status);
  if (!isValidObjectId(id)) return { error: "Event not found" };

  await connectDb();
  // Returns the event as it was before this change.
  const before = await EventModel.findByIdAndUpdate(id, { status: next });
  if (!before) return { error: "Event not found" };

  revalidatePath("/admin", "layout");
  if (next !== "cancelled" || before.status !== "published") return {};
  return { emailed: await emailEveryone("eventCancelled", id) };
}

export async function sendReminder(
  id: string,
): Promise<{ error?: string; emailed?: SendResult }> {
  await requireAdmin();
  if (!isValidObjectId(id)) return { error: "Event not found" };

  await connectDb();
  if (!(await EventModel.exists({ _id: id, status: "published" }))) {
    return { error: "Reminders need a published event" };
  }
  return { emailed: await emailEveryone("reminder", id) };
}

const announcementSchema = z
  .string()
  .trim()
  .min(1, "Write a message")
  .max(2000, "Keep it under 2000 characters");

export async function postAnnouncement(id: string, message: unknown) {
  await requireAdmin();
  const parsed = announcementSchema.safeParse(message);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!isValidObjectId(id)) return { error: "Event not found" };

  await connectDb();
  const posted = { $push: { announcements: { message: parsed.data } } };
  if (!(await EventModel.findByIdAndUpdate(id, posted))) {
    return { error: "Event not found" };
  }
  revalidatePath("/admin", "layout");
  return {};
}

export async function deleteAnnouncement(id: string, announcementId: string) {
  await requireAdmin();
  if (!isValidObjectId(id) || !isValidObjectId(announcementId)) {
    return { error: "Announcement not found" };
  }

  await connectDb();
  await EventModel.updateOne(
    { _id: id },
    { $pull: { announcements: { _id: announcementId } } },
  );
  revalidatePath("/admin", "layout");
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
  revalidatePath("/admin", "layout");
  return {};
}
