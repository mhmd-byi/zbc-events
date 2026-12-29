"use server";

import { revalidatePath } from "next/cache";
import { allowed } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import { DefaultFormModel } from "@/lib/models/default-form";
import {
  cleanForm,
  describeFormIssue,
  registrationFormSchema,
  withStandardFields,
} from "@/lib/registration-form";

/** Events already made keep the form they have. */
export async function saveDefaultForm(
  input: unknown,
): Promise<{ error?: string }> {
  if (!(await allowed("defaultForm"))) {
    return { error: "You don't have permission to do that" };
  }
  const parsed = registrationFormSchema.safeParse(input);
  if (!parsed.success) {
    return { error: describeFormIssue(parsed.error.issues[0]) };
  }

  await connectDb();
  await DefaultFormModel.findOneAndUpdate(
    {},
    { form: withStandardFields(cleanForm(parsed.data)) },
    { upsert: true },
  );
  revalidatePath("/admin", "layout");
  return {};
}
