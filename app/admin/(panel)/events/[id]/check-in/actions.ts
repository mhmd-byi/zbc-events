"use server";

import { revalidatePath } from "next/cache";
import { checkIn, registerWalkIn } from "@/lib/registrations";
import { readTicketCode } from "@/lib/tickets";

// checkIn and registerWalkIn both require the organizer to be signed in.

export async function checkInRegistration(
  eventId: string,
  registrationId: string,
  letIn = false,
) {
  const result = await checkIn(eventId, registrationId, letIn);
  if (result.outcome === "in") revalidatePath("/admin", "layout");
  return result;
}

export async function scanTicket(eventId: string, code: string) {
  return checkInRegistration(eventId, readTicketCode(String(code)) ?? "");
}

export async function addWalkIn(
  eventId: string,
  input: unknown,
  letIn: boolean,
) {
  const result = await registerWalkIn(eventId, input, letIn);
  if ("name" in result) revalidatePath("/admin", "layout");
  return result;
}
