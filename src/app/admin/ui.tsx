import { STATUS_LABELS, type Status } from "@/lib/types";

const STATUS_STYLES: Record<Status, string> = {
  new: "bg-gold/25 text-[#7a5a00]",
  contacted: "bg-navy/10 text-navy",
  bought: "bg-success/15 text-success",
  passed: "bg-ink/10 text-muted",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export const money = (n: number) => `$${n.toLocaleString("en-US")}`;

/**
 * Servers (e.g. Vercel) run in UTC, so always format times in the business's own time zone.
 * Override with BUSINESS_TIMEZONE (an IANA name like "America/New_York").
 */
const TIME_ZONE = process.env.BUSINESS_TIMEZONE || "America/Chicago";

/** Short form for the inbox list, e.g. "Nov 30, 9:44 PM CST". */
export const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: TIME_ZONE,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

/** Full form for an offer's page, e.g. "Nov 30, 2026, 9:44 PM CST". */
export const formatWhenFull = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
