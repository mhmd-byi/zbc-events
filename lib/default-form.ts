import "server-only";
import { requirePermission } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import { DefaultFormModel } from "@/lib/models/default-form";
import { readForm, type RegistrationForm } from "@/lib/registration-form";

/** What new events start with. null until someone has saved one. */
export async function findDefaultForm() {
  await connectDb();
  const doc = await DefaultFormModel.findOne().lean();
  return (doc?.form as RegistrationForm | undefined) ?? null;
}

export async function getDefaultForm() {
  await requirePermission("defaultForm");
  return readForm(await findDefaultForm());
}
