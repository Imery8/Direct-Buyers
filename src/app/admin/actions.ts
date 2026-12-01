"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ADMIN_COOKIE, checkPassword, createSessionToken, requireAdmin } from "@/lib/auth";
import { updateStatus } from "@/lib/store";
import { STATUSES, type Status } from "@/lib/types";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function login(_prev: string | null, formData: FormData): Promise<string | null> {
  if (!rateLimit(`login:${clientIp(await headers())}`, 10, 15 * 60 * 1000))
    return "Too many attempts. Try again in 15 minutes.";

  const password = String(formData.get("password") ?? "");
  if (!checkPassword(password)) return "Wrong password";

  const { token, expires } = createSessionToken();
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });

  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/admin") ? next : "/admin");
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

export async function setStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as Status;
  if (!id || !STATUSES.includes(status)) return;
  await updateStatus(id, status);
  revalidatePath("/admin");
  revalidatePath(`/admin/${id}`);
}
