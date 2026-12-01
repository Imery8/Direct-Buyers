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
