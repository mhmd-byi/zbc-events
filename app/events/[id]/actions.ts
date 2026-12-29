"use server";

import { registerForEvent } from "@/lib/registrations";
import { findTicket } from "@/lib/tickets";

/** No sign-in: registerForEvent validates everything it is given. */
export async function register(eventId: string, input: unknown) {
  return registerForEvent(eventId, input);
}

/** No sign-in: findTicket needs the ITS number and a phone or email to match. */
export async function lookupTicket(eventId: string, input: unknown) {
  return findTicket(eventId, input);
}
