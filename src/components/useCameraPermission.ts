"use client";

import { useEffect, useState } from "react";

/**
 * Tracks whether the camera is blocked for this site, without ever showing a prompt.
 *
 * "Take photo" opens the phone's own camera straight away unless this says "denied".
 * When the camera is blocked in the phone's settings, the browser opens a black camera
 * screen instead of asking, and no website can override that. So in that one case we
 * show how to turn it back on.
 *
 * "unsupported" means the browser can't tell us (older browsers, some in-app browsers).
 */
export type CameraState = "unknown" | "granted" | "prompt" | "denied" | "unsupported";

async function queryCameraState(onChange: (s: CameraState) => void): Promise<CameraState> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) return "unsupported";
  try {
    const status = await navigator.permissions.query({ name: "camera" as PermissionName });
    status.onchange = () => onChange(status.state as CameraState);
    return status.state as CameraState;
  } catch {
    return "unsupported"; // e.g. Firefox doesn't support querying "camera"
  }
}

export function useCameraPermission(): CameraState {
  const [state, setState] = useState<CameraState>("unknown");

  useEffect(() => {
    let active = true;
    const update = (s: CameraState) => active && setState(s);
    queryCameraState(update).then(update);
    // Re-check when the seller comes back from the Settings app.
    const onVisible = () => {
      if (document.visibilityState === "visible") queryCameraState(update).then(update);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  return state;
}

export type ProbeResult = { result: "allowed" | "denied" | "nocamera" | "error" | "unavailable"; ms: number };

/**
 * Briefly try the camera to learn whether it's usable. iPhone Safari reports "prompt" even when
 * the camera is set to Deny, so asking the browser isn't enough; actually trying is the only
 * reliable signal. Allowed → succeeds instantly. Denied → fails instantly, no prompt.
 * Set to "Ask" → the browser shows its own permission prompt (unavoidable), then succeeds or fails.
 */
export async function probeCamera(): Promise<ProbeResult> {
  const t0 = performance.now();
  const ms = () => performance.now() - t0;
  if (!navigator.mediaDevices?.getUserMedia) return { result: "unavailable", ms: 0 };
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    stream.getTracks().forEach((t) => t.stop()); // we only wanted to know; the phone's camera app takes the photo
    return { result: "allowed", ms: ms() };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") return { result: "denied", ms: ms() };
    if (name === "NotFoundError" || name === "OverconstrainedError") return { result: "nocamera", ms: ms() };
    return { result: "error", ms: ms() };
  }
}

export type Platform = "ios-safari" | "ios-other" | "android" | "in-app" | "other";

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
