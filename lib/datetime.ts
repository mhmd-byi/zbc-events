// Event times are entered and shown in India time, which has no daylight saving,
// so the result does not depend on where the server or browser is.
const IST_OFFSET_MINUTES = 330;

export function fromIstInput(value: string) {
  return new Date(`${value}:00+05:30`);
}

export function toIstInput(date: Date) {
  return new Date(date.getTime() + IST_OFFSET_MINUTES * 60_000)
    .toISOString()
    .slice(0, 16);
}

const formatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatIst(date: Date) {
  return formatter.format(date);
}
