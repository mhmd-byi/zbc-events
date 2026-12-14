"use client";

import type QrScanner from "qr-scanner";
import { useEffect, useEffectEvent, useRef } from "react";

/** The camera view. It reads codes for as long as it is on the page. */
export function Scanner({
  onCode,
  onFail,
}: {
  onCode: (code: string) => void;
  onFail: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const last = useRef({ code: "", seenAt: 0 });

  const decoded = useEffectEvent((code: string) => {
    const now = Date.now();
    // The camera reads the same ticket many times a second. Act on it once,
    // until it has been out of view for a few seconds.
    const repeat =
      code === last.current.code && now - last.current.seenAt < 3000;
    last.current = { code, seenAt: now };
    if (!repeat) onCode(code);
  });
  const failed = useEffectEvent(onFail);

  useEffect(() => {
    const parent = container.current!;
    // A new video element each time, so a scanner that is still shutting down
    // cannot stop the next one's camera.
    const video = document.createElement("video");
    video.className = "w-full rounded-lg";
    parent.append(video);
    let scanner: QrScanner | undefined;
    let stopped = false;

    // Loaded on demand: it needs the browser, and only this view uses it.
    async function start() {
      const { default: Camera } = await import("qr-scanner");
      if (stopped) return;
      scanner = new Camera(video, ({ data }) => decoded(data), {
        preferredCamera: "environment",
        returnDetailedScanResult: true,
        highlightScanRegion: true,
        maxScansPerSecond: 5,
      });
      await scanner.start();
    }
    start().catch(() => {
      if (!stopped) failed();
    });

    return () => {
      stopped = true;
      scanner?.destroy();
      parent.replaceChildren();
    };
  }, []);

  return <div ref={container} className="relative mx-auto w-full max-w-sm" />;
}
