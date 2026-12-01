"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Tracks whether this site may use the camera.
 *
 * Browsers never let a site override a "Deny": if the camera is blocked in the phone's
 * settings, the browser won't even show a prompt. So the best a site can do is:
 *  - "prompt": ask first (via getUserMedia) instead of opening a black camera screen
 *  - "denied": explain how to turn it back on, and offer the photo library instead
 *
 * "unsupported" means the browser can't tell us (older browsers, some in-app browsers);
 * we then just open the camera the normal way.
 */
export type CameraState = "unknown" | "granted" | "prompt" | "denied" | "nocamera" | "unsupported";

/** Ask the browser (without prompting) whether the camera is allowed for this site. */
async function queryCameraState(onChange: (s: CameraState) => void): Promise<CameraState> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return "unsupported";
  try {
    const status = await navigator.permissions.query({ name: "camera" as PermissionName });
    status.onchange = () => onChange(status.state as CameraState);
    return status.state as CameraState;
  } catch {
    return "unsupported"; // e.g. Firefox doesn't support querying "camera"
  }
}

export function useCameraPermission() {
  const [state, setState] = useState<CameraState>("unknown");

  const recheck = useCallback(() => queryCameraState(setState).then(setState), []);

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

  /** Show the browser's real permission prompt. Resolves to the resulting state. */
  const request = useCallback(async (): Promise<CameraState | "error"> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      stream.getTracks().forEach((t) => t.stop()); // we only wanted the permission
      setState("granted");
      return "granted";
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      const next: CameraState | "error" =
        name === "NotAllowedError" || name === "SecurityError"
          ? "denied"
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? "nocamera"
            : "error"; // e.g. camera busy in another app
      if (next !== "error") setState(next);
      return next;
    }
  }, []);

  return { state, request, recheck };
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
