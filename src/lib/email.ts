import "server-only";
import { BUSINESS_NAME, config } from "./config";
import type { Submission } from "./types";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const money = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Email the business that a new car offer came in, with a link to it in the admin inbox. */
export async function sendNewSubmissionEmail(sub: Submission) {
  const link = `${config.siteUrl}/admin/${sub.id}`;
  const car = `${sub.year} ${sub.make} ${sub.model}`;
  const subject = `New car offer: ${car} — ${money(sub.askingPrice)}`;

  const rows: [string, string][] = [
    ["Car", car],
    ["Mileage", `${sub.mileage.toLocaleString("en-US")} mi`],
    ["Condition", sub.condition ?? "—"],
    ["Asking price", money(sub.askingPrice)],
    ["Photos", String(sub.photos.length)],
    ["Name", sub.name],
    ["Phone", sub.phone || "—"],
    ["Email", sub.email || "—"],
    ["ZIP", sub.zip],
  ];

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1c2333">
    <h2 style="margin:0 0 4px">New car offer</h2>
    <p style="margin:0 0 16px;color:#5b6475">Submitted to ${BUSINESS_NAME}</p>
    <table style="border-collapse:collapse;width:100%">
      ${rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:6px 0;color:#5b6475;width:130px">${esc(k)}</td><td style="padding:6px 0;font-weight:600">${esc(v)}</td></tr>`,
        )
        .join("")}
    </table>
    ${sub.comments ? `<p style="margin:16px 0 0;padding:12px;background:#f5f3ee;border-radius:8px;white-space:pre-wrap">${esc(sub.comments)}</p>` : ""}
    <p style="margin:24px 0">
      <a href="${link}" style="background:#13294b;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">View photos &amp; details</a>
    </p>
    <p style="font-size:12px;color:#8a92a3">${esc(link)}</p>
  </div>`;

  const text = `New car offer\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n${
    sub.comments ? `\nComments:\n${sub.comments}\n` : ""
  }\nView photos & details: ${link}\n`;

  if (!config.resendApiKey || !config.notifyEmail) {
    console.log(`[email] RESEND_API_KEY or NOTIFY_EMAIL not set — would have sent:\nSubject: ${subject}\n${text}`);
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.resendApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: config.emailFrom,
      to: config.notifyEmail.split(",").map((s) => s.trim()).filter(Boolean),
      reply_to: sub.email || undefined,
      subject,
      html,
      text,
    }),
  });
  if (!res.ok) throw new Error(`Resend error ${res.status}: ${await res.text()}`);
}
