import "server-only";

// Sends through Resend, the same way the mentor-mentee app does.

export type Email = { to: string; subject: string; text: string; html: string };

export type SendResult = {
  sent: number;
  total: number;
  /** Why some were not sent, or null when all were. */
  problem: string | null;
};

// The app's address, for links in emails. Never taken from a request, which
// could be forged to point a link elsewhere.
function appUrl() {
  const url = process.env.APP_URL;
  if (url) return url.replace(/\/+$/, "");
  return process.env.NODE_ENV === "development"
    ? "http://localhost:3000"
    : null;
}

// Names and event details are typed by people, so must not be read as HTML.
function escapeHtml(text: string) {
  return text.replace(
    /[&<>"']/g,
    (character) => `&#${character.charCodeAt(0)};`,
  );
}

export function buildEmail(
  to: string,
  subject: string,
  paragraphs: string[],
  link: { label: string; path: string },
): Email {
  const base = appUrl();
  const url = base ? `${base}${link.path}` : "";
  const body = paragraphs
    .map((line) => `<p style="white-space:pre-line">${escapeHtml(line)}</p>`)
    .join("");

  return {
    to,
    subject,
    text: [...paragraphs, url && `${link.label}: ${url}`]
      .filter(Boolean)
      .join("\n\n"),
    html: url
      ? `${body}<p><a href="${escapeHtml(url)}">${escapeHtml(link.label)}</a></p>`
      : body,
  };
}

/** Hands a request to Resend. Returns null when it was accepted. */
async function post(path: string, body: unknown) {
  const request = () =>
    fetch(`https://api.resend.com${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

  try {
    let response = await request();
    if (response.status === 429) {
      // Too many at once: wait a moment and try one more time.
      await new Promise((resolve) => setTimeout(resolve, 1000));
      response = await request();
    }
    if (response.ok) return null;

    const reply = await response.text();
    let reason = reply;
    try {
      reason = JSON.parse(reply).message ?? reply;
    } catch {}
    return {
      status: response.status,
      message: `Resend refused the email (${response.status}): ${reason}`,
    };
  } catch (error) {
    console.error(error);
    return { status: 0, message: "Couldn't reach Resend" };
  }
}

// The most Resend takes in one batch.
const BATCH_SIZE = 100;

export async function sendEmails(emails: Email[]): Promise<SendResult> {
  const total = emails.length;
  const from = process.env.EMAIL_FROM;
  let sent = 0;
  let problem: string | null = null;

  if (total > 0 && (!process.env.RESEND_API_KEY || !from)) {
    problem = "Email is not set up. Add RESEND_API_KEY and EMAIL_FROM.";
  } else {
    const messages = emails.map((email) => ({ from, ...email }));
    for (let start = 0; start < total; start += BATCH_SIZE) {
      const batch = messages.slice(start, start + BATCH_SIZE);
      const refusal = await post("/emails/batch", batch);
      if (!refusal) {
        sent += batch.length;
        continue;
      }
      problem = refusal.message;
      // 422 means something in the batch is invalid, which fails all of it, so
      // send these one at a time. Anything else, such as the daily limit or a
      // wrong key, would stop the rest too.
      if (refusal.status !== 422) break;
      for (const message of batch) {
        const failed = await post("/emails", message);
        if (failed) problem = failed.message;
        else sent += 1;
      }
    }
  }

  if (sent === total) return { sent, total, problem: null };
  console.error(`Sent ${sent} of ${total} emails. ${problem}`);
  return { sent, total, problem };
}
