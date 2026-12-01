"use client";

import type { Platform } from "./useCameraPermission";

const STEPS: Record<Platform, { title: string; steps: string[] }> = {
  "ios-safari": {
    title: "Turn on the camera in Safari",
    steps: [
      "Tap the page menu (aA or ⋯) in the address bar, then Website Settings → Camera → Allow.",
      "If that doesn't help: open the Settings app → Apps → Safari → Camera → choose Ask or Allow.",
      "Come back here and tap Take photo again.",
    ],
  },
  "ios-other": {
    title: "Turn on the camera for your browser",
    steps: [
      "Open the Settings app, find your browser (e.g. Chrome) in the Apps list, and turn on Camera.",
      "Come back here and tap Take photo again.",
    ],
  },
  android: {
    title: "Turn on the camera in Chrome",
    steps: [
      "Tap the icon to the left of the web address → Permissions (or Site settings) → Camera → Allow.",
      "If it's blocked for every site: Chrome menu ⋮ → Settings → Site settings → Camera → allow it.",
      "Come back here and tap Take photo again.",
    ],
  },
  "in-app": {
    title: "This app's browser can't use the camera",
    steps: [
      "Open this page in Safari or Chrome instead: tap ⋯ or the share button, then Open in browser.",
      "Or choose photos you already took (below).",
    ],
  },
  other: {
    title: "Camera access is blocked",
    steps: [
      "Open your browser's site settings for this page and allow the camera.",
      "Come back here and tap Take photo again.",
    ],
  },
};

export default function CameraHelp({
  platform,
  onChooseInstead,
  onTryAgain,
  onClose,
}: {
  platform: Platform;
  onChooseInstead: () => void;
  onTryAgain: () => void;
  onClose: () => void;
}) {
  const { title, steps } = STEPS[platform];
  return (
    <div role="alert" className="relative mt-3 rounded-xl border border-gold/60 bg-gold/10 p-4 text-sm text-ink">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-black/5"
      >
        ×
      </button>
      <p className="pr-6 font-semibold">{title}</p>
      <p className="mt-1 text-muted">Your phone is set to block the camera for this site, so we can&rsquo;t open it.</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onChooseInstead} className="rounded-lg bg-navy px-3 py-2 font-semibold text-white">
          Choose photos instead
        </button>
        {platform !== "in-app" && (
          <button type="button" onClick={onTryAgain} className="rounded-lg px-3 py-2 font-semibold text-navy ring-1 ring-line">
            I turned it on, try again
          </button>
        )}
      </div>
    </div>
  );
}
