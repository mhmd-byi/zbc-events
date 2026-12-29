"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allowed, requireUser } from "@/lib/auth";
import { fromIstInput } from "@/lib/datetime";
import { connectDb } from "@/lib/db";
import { findDefaultForm } from "@/lib/default-form";
import type { SendResult } from "@/lib/email";
import { eventInputSchema } from "@/lib/event-schema";
import { imageTypes } from "@/lib/files";
import { EventModel } from "@/lib/models/event";
import { RegistrationModel } from "@/lib/models/registration";
import { UserModel } from "@/lib/models/user";
import { emailEveryone, notify } from "@/lib/notifications";
import { can } from "@/lib/permissions";
import {
  cleanForm,
  describeFormIssue,
  registrationFormSchema,
  withStandardFields,
} from "@/lib/registration-form";
import { fillSeats, freeSeat } from "@/lib/registrations";
import { aboutPictures, cleanAbout } from "@/lib/rich-text";
import { deleteFiles, putFile, readUpload } from "@/lib/storage";

const noPermission = "You don't have permission to do that";

/** May the signed-in person approve or cancel this registration? */
async function mayManageRegistration(id: string) {
  const user = await requireUser();
  if (!isValidObjectId(id)) return false;
  await connectDb();
  const found = await RegistrationModel.findById(id, "eventId").lean();
  return !!found && can(user, "manageRegistrations", String(found.eventId));
}

/** Creates an event when id is null, otherwise updates it. */
export async function saveEvent(id: string | null, input: unknown) {
  const user = await requireUser();
  const may =
    id === null ? can(user, "createEvents") : can(user, "editEvents", id);
  if (!may) return { error: noPermission };

  const parsed = eventInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (id !== null && !isValidObjectId(id)) return { error: "Event not found" };

  const { startsAt, endsAt, capacity, closesAt, fee, about, ...rest } =
    parsed.data;
  const data = {
    ...rest,
    about: cleanAbout(about),
    startsAt: fromIstInput(startsAt),
    endsAt: endsAt ? fromIstInput(endsAt) : null,
    capacity: capacity ? Number(capacity) : null,
    fee: fee ? Number(fee) : null,
    registrationClosesAt: closesAt ? fromIstInput(closesAt) : null,
  };

  await connectDb();
  if (id === null) {
    // New events start with a copy of the default registration form.
    const event = await EventModel.create({
      ...data,
      registrationForm: await findDefaultForm(),
    });
    // Whoever makes an event can go on working on it.
    if (!user.allEvents) {
      await UserModel.updateOne(
        { _id: user.id },
        { $addToSet: { eventIds: event._id } },
      );
    }
  } else {
    // Returns the event as it was, so pictures taken out of the text can go.
    const before = await EventModel.findByIdAndUpdate(id, data);
    if (!before) return { error: "Event not found" };
    const kept = new Set(aboutPictures(data.about));
    await deleteFiles(
      aboutPictures(before.about ?? "")
        .filter((name) => !kept.has(name))
        .map((name) => `about/${name}`),
    );
    // A raised or removed seat limit lets people off the waitlist.
    await fillSeats(id);
  }

  revalidatePath("/admin", "layout");
  return {};
}

// An event's pictures: where each is kept in storage, and what the browser
// calls the file it sends.
const pictures = {
  banner: { folder: "banners", part: "banner" },
  paymentQr: { folder: "payment-qr", part: "qr" },
} as const;

/** Replaces a picture of the event with the given image, or removes it when data is null. */
async function replacePicture(
  id: string,
  picture: keyof typeof pictures,
  data: FormData | null,
): Promise<{ error?: string }> {
  if (!isValidObjectId(id)) return { error: "Event not found" };
  const { folder, part } = pictures[picture];

  let name = "";
  if (data) {
    const upload = await readUpload(data.get(part), imageTypes);
    if (!upload.bytes) return { error: upload.error };
    name = upload.fileName;
    try {
      await putFile({
        key: `${folder}/${name}`,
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
  const before = await EventModel.findByIdAndUpdate(id, { [picture]: name });
  if (!before) return { error: "Event not found" };
  if (before[picture]) await deleteFiles([`${folder}/${before[picture]}`]);

  revalidatePath("/admin", "layout");
  return {};
}

/** Replaces the banner with the given image, or removes it when data is null. */
export async function setBanner(id: string, data: FormData | null) {
  if (!(await allowed("editEvents", id))) return { error: noPermission };
  return replacePicture(id, "banner", data);
}

/**
 * Stores a picture for an About text and returns its address. eventId is null
 * while a new event is being written.
 */
export async function uploadAboutPicture(
  eventId: string | null,
  data: FormData,
): Promise<{ error?: string; src?: string }> {
  const may =
    eventId === null
      ? await allowed("createEvents")
      : await allowed("editEvents", eventId);
  if (!may) return { error: noPermission };

  const upload = await readUpload(data.get("picture"), imageTypes);
  if (!upload.bytes) return { error: upload.error };
  try {
    await putFile({
      key: `about/${upload.fileName}`,
      bytes: upload.bytes,
      type: upload.type,
    });
  } catch (error) {
    console.error(error);
    return { error: "Could not save the picture. Check the R2 settings." };
  }
  return { src: `/about-images/${upload.fileName}` };
}

/** The same for the image of the payment QR code. */
export async function setPaymentQr(id: string, data: FormData | null) {
  if (!(await allowed("editEvents", id))) return { error: noPermission };
  return replacePicture(id, "paymentQr", data);
}

export async function approveRegistration(id: string) {
  if (!(await mayManageRegistration(id))) return { error: noPermission };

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
  if (!(await mayManageRegistration(id))) return { error: noPermission };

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
  if (!(await allowed("publishEvents", id))) return { error: noPermission };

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
  if (!(await allowed("messages", id))) return { error: noPermission };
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
  if (!(await allowed("messages", id))) return { error: noPermission };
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
  if (!(await allowed("messages", id))) return { error: noPermission };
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
  if (!(await allowed("editEvents", id))) return { error: noPermission };

  const parsed = registrationFormSchema.safeParse(input);
  if (!parsed.success) {
    return { error: describeFormIssue(parsed.error.issues[0]) };
  }
  if (!isValidObjectId(id)) return { error: "Event not found" };

  await connectDb();
  const registrationForm = withStandardFields(cleanForm(parsed.data));
  if (!(await EventModel.findByIdAndUpdate(id, { registrationForm }))) {
    return { error: "Event not found" };
  }
  revalidatePath("/admin", "layout");
  return {};
}
