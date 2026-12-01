"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type CameraFailure = "denied" | "nocamera" | "busy";

/**
 * Full-screen camera inside the page.
 *
 * Why not the phone's own camera app? Browsers only let a page open it straight from a tap, and the
 * permission prompt "uses up" that tap, so sellers had to tap twice. A live camera view has no such
 * rule: after "Allow" it starts immediately, and sellers can take several photos in a row.
 */
export default function CameraCapture({
  maxShots,
  onDone,
  onFail,
}: {
  /** How many more photos the form can take. */
  maxShots: number;
  /** Called with the photos taken (possibly none) when the seller closes the camera. */
  onDone: (files: File[]) => void;
  /** Called if the camera can't start; the form shows the matching help. */
  onFail: (why: CameraFailure) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [ready, setReady] = useState(false);
  const [shots, setShots] = useState<{ file: File; url: string }[]>([]);
  const [flash, setFlash] = useState(false);
  // Keep the latest callback without restarting the camera when the form re-renders.
  const onFailRef = useRef(onFail);
  useEffect(() => {
    onFailRef.current = onFail;
  }, [onFail]);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Start (or restart, when flipping) the camera. On iPhone with the camera set to "Ask", this is
  // what shows Safari's permission prompt; when it's blocked, it fails right away.
  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        stop();
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          video.play().catch(() => {});
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const name = err instanceof DOMException ? err.name : "";
        onFailRef.current(
          name === "NotAllowedError" || name === "SecurityError"
            ? "denied"
            : name === "NotFoundError" || name === "OverconstrainedError"
              ? "nocamera"
              : "busy",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [facing, stop]);

  // Turn the camera off and free photo previews when the screen closes.
  const shotsRef = useRef(shots);
  useEffect(() => {
    shotsRef.current = shots;
  }, [shots]);
  useEffect(
    () => () => {
      stop();
      shotsRef.current.forEach((s) => URL.revokeObjectURL(s.url));
    },
    [stop],
  );

  // Keep the page behind from scrolling while the camera is open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Photos are saved asynchronously; track them so a quick "Done" never drops the last shot.
  const takenRef = useRef<File[]>([]);
  const pendingRef = useRef<Promise<void>[]>([]);
  const [finishing, setFinishing] = useState(false);

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || takenRef.current.length + pendingRef.current.length >= maxShots) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    const saved = new Promise<void>((resolve) =>
      canvas.toBlob(
        (blob) => {
          if (blob) {
            const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
            takenRef.current.push(file);
            setShots((s) => [...s, { file, url: URL.createObjectURL(file) }]);
          }
          pendingRef.current = pendingRef.current.filter((p) => p !== saved);
          resolve();
        },
        "image/jpeg",
        0.9,
      ),
    );
    pendingRef.current.push(saved);
    setFlash(true);
    setTimeout(() => setFlash(false), 120);
  }

  async function finish() {
    if (finishing) return;
    setFinishing(true);
    await Promise.all(pendingRef.current);
    stop();
    onDone([...takenRef.current]);
  }

  const full = shots.length >= maxShots;

  return (
    <div role="dialog" aria-modal="true" aria-label="Camera" className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="relative flex-1 overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          onLoadedData={() => setReady(true)}
          className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`}
        />
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/80">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Starting camera…
          </div>
        )}
        {flash && <div className="absolute inset-0 bg-white/70" />}

        {/* Top bar */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={finish}
            aria-label="Close camera"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-2xl"
          >
            ×
          </button>
          <span className="rounded-full bg-black/50 px-3 py-1 text-sm">
            {full ? "Photo limit reached" : `${shots.length} taken · ${maxShots - shots.length} left`}
          </span>
          <button
            type="button"
            onClick={() => {
              setReady(false);
              setFacing((f) => (f === "environment" ? "user" : "environment"));
            }}
            aria-label="Switch camera"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M4 9a8 8 0 0 1 14.3-3.3L20 7.5M20 4v3.5h-3.5M20 15a8 8 0 0 1-14.3 3.3L4 16.5M4 20v-3.5h3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="flex items-center justify-between gap-3 bg-black px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
        <div className="flex h-14 w-24 items-center">
          {shots.length > 0 && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shots[shots.length - 1].url} alt="Last photo taken" className="h-14 w-14 rounded-lg object-cover ring-2 ring-white/70" />
          )}
        </div>
        <button
          type="button"
          onClick={capture}
          disabled={!ready || full}
          aria-label="Take photo"
          className="h-[72px] w-[72px] shrink-0 rounded-full border-4 border-white bg-white/90 transition active:scale-90 disabled:opacity-40"
        />
        <button
          type="button"
          onClick={finish}
          className="w-24 rounded-full bg-gold px-4 py-2.5 text-center font-bold text-navy"
        >
          {shots.length ? `Done (${shots.length})` : "Cancel"}
        </button>
      </div>
    </div>
  );
}
