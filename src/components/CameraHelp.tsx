"use client";

export type Platform = "ios-safari" | "ios-other" | "android" | "in-app" | "other";

/** Which set of "turn the camera back on" steps to show. */
export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/FBAN|FBAV|Instagram|Line\/|GSA\/|Snapchat|TikTok|wv\)/i.test(ua)) return "in-app";
  if (/Android/.test(ua)) return "android";
  // iPads report themselves as Macs; a Mac with a touchscreen is an iPad.
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS|FxiOS|EdgiOS/.test(ua) ? "ios-other" : "ios-safari";
  return "other";
}

const AGAIN = "Come back here and tap Add photos again.";

const STEPS: Record<Platform, { title: string; steps: string[] }> = {
  "ios-safari": {
    title: "Turn on the camera in Safari",
    steps: [
      "Tap the page menu (aA or ⋯) in the address bar, then Website Settings → Camera → Allow.",
      "If that doesn't help: open the Settings app → Apps → Safari → Camera → choose Ask or Allow.",
      AGAIN,
    ],
  },
  "ios-other": {
    title: "Turn on the camera for your browser",
    steps: ["Open the Settings app, find your browser (e.g. Chrome) in the Apps list, and turn on Camera.", AGAIN],
  },
  android: {
    title: "Turn on the camera in Chrome",
    steps: [
      "Tap the icon to the left of the web address → Permissions (or Site settings) → Camera → Allow.",
      "If it's blocked for every site: Chrome menu ⋮ → Settings → Site settings → Camera → allow it.",
      AGAIN,
    ],
  },
  "in-app": {
    title: "This app's browser can't use the camera",
    steps: ["Open this page in Safari or Chrome instead: tap ⋯ or the share button, then Open in browser."],
  },
  other: {
    title: "Camera access may be blocked",
    steps: ["Open your browser's site settings for this page and allow the camera.", AGAIN],
  },
};

export default function CameraHelp({
  platform,
  onTryAgain,
  onClose,
}: {
  platform: Platform;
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
      <p className="mt-1 text-muted">Your phone may be blocking the camera for this site.</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className="mt-2 text-muted">
        Or use photos you already took: tap <strong>Add photos</strong> and choose <strong>Photo Library</strong>.
      </p>
      <button type="button" onClick={onTryAgain} className="mt-3 rounded-lg bg-navy px-3 py-2 font-semibold text-white">
        Try again
      </button>
    </div>
  );
}
