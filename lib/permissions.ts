// Shared by the user form and the server.

export const permissions = [
  { id: "dashboard", label: "View dashboard" },
  { id: "createEvents", label: "Create events" },
  { id: "editEvents", label: "Edit events and their forms" },
  { id: "publishEvents", label: "Publish and cancel events" },
  { id: "viewRegistrations", label: "View registrations and export" },
  {
    id: "manageRegistrations",
    label: "Approve and cancel registrations (includes viewing them)",
  },
  { id: "door", label: "Check-in and walk-ins" },
  { id: "messages", label: "Announcements and emails" },
  { id: "viewFeedback", label: "View feedback" },
  { id: "defaultForm", label: "Change the default form for new events" },
  { id: "manageUsers", label: "Manage users" },
] as const;

export type Permission = (typeof permissions)[number]["id"];

export const permissionIds = permissions.map(
  (permission) => permission.id,
) as [Permission, ...Permission[]];

/** What someone may do, and to which events. */
export type Access = {
  permissions: Permission[];
  allEvents: boolean;
  eventIds: string[];
};

export function canSee(access: Access, eventId: string) {
  return access.allEvents || access.eventIds.includes(eventId);
}

/** Leave eventId out for things that are not about one event. */
export function can(access: Access, permission: Permission, eventId?: string) {
  return (
    access.permissions.includes(permission) &&
    (eventId === undefined || canSee(access, eventId))
  );
}

/** Whether the first person's access includes all of the second's. */
export function covers(holder: Access, other: Access) {
  return (
    other.permissions.every((p) => holder.permissions.includes(p)) &&
    (holder.allEvents ||
      (!other.allEvents &&
        other.eventIds.every((id) => holder.eventIds.includes(id))))
  );
}
