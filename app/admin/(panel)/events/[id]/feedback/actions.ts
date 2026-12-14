"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allowed } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import type { SendResult } from "@/lib/email";
import { EventModel } from "@/lib/models/event";
import { emailEveryone } from "@/lib/notifications";
import {
  allQuestions,
  cleanForm,
  describeFormIssue,
  registrationFormSchema,
} from "@/lib/registration-form";

const noPermission = "You don't have permission to do that";

const settingsSchema = z.object({
  feedbackOpen: z.boolean(),
  feedbackNames: z.boolean(),
});

export async function setFeedbackSettings(id: string, input: unknown) {
  if (!(await allowed("editEvents", id))) return { error: noPermission };
  const settings = settingsSchema.safeParse(input);
  if (!settings.success || !isValidObjectId(id)) {
    return { error: "Event not found" };
  }

  await connectDb();
  if (!(await EventModel.findByIdAndUpdate(id, settings.data))) {
    return { error: "Event not found" };
  }
  revalidatePath("/admin", "layout");
  return {};
}

export async function saveFeedbackForm(id: string, input: unknown) {
  if (!(await allowed("editEvents", id))) return { error: noPermission };

  const parsed = registrationFormSchema.safeParse(input);
  if (!parsed.success) {
    return { error: describeFormIssue(parsed.error.issues[0]) };
  }
  if (allQuestions(parsed.data).some((q) => q.type === "file")) {
    return { error: "Feedback forms do not take files" };
  }
  if (!isValidObjectId(id)) return { error: "Event not found" };

  await connectDb();
  const feedbackForm = cleanForm(parsed.data);
  if (!(await EventModel.findByIdAndUpdate(id, { feedbackForm }))) {
    return { error: "Event not found" };
  }
  revalidatePath("/admin", "layout");
  return {};
}

/** Emails the link to everyone who attended and has not answered. */
export async function requestFeedback(
  id: string,
): Promise<{ error?: string; emailed?: SendResult }> {
  if (!(await allowed("messages", id))) return { error: noPermission };
  if (!isValidObjectId(id)) return { error: "Event not found" };

  await connectDb();
  const open = { _id: id, status: "published" as const, feedbackOpen: true };
  if (!(await EventModel.exists(open))) {
    return { error: "Turn on feedback for this published event first" };
  }
  return { emailed: await emailEveryone("feedback", id) };
}
