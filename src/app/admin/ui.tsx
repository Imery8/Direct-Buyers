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

export const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
