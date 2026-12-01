"use client";

import { useActionState } from "react";
import { login } from "../actions";

export default function LoginForm({ next }: { next?: string }) {
  const [error, action, pending] = useActionState(login, null);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Password
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          autoFocus
          required
          className="rounded-xl border border-line bg-white px-3.5 py-3 text-base font-normal outline-none focus:border-navy focus:ring-4 focus:ring-navy/10"
        />
      </label>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <button
        disabled={pending}
        className="rounded-xl bg-navy px-5 py-3 font-semibold text-white hover:bg-navy-dark disabled:opacity-70"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
