import { useCallback, useEffect, useRef, useState } from "react";
import { resolveHardprintVideoSrc } from "../constants/hardprintVideo";

function VideoLoadError({ sampleSrc, className = "" }) {
  return (
    <div
      className={`rounded-2xl border border-amber-200 bg-amber-50 px-4 py-5 text-left text-sm text-amber-950 ${className}`}
    >
      <p className="font-semibold mb-1">Video could not be loaded</p>
      <p className="text-amber-900/90 leading-relaxed">
        Open{" "}
        <a href={sampleSrc} className="underline font-medium" target="_blank" rel="noopener noreferrer">
          {sampleSrc}
        </a>{" "}
        in a new tab to confirm the file plays.
      </p>
    </div>
  );
}

/**
 * @param {string} src — hang tutorial path or URL
 * @param {boolean} [prefetch=false] — load buffer early (accordion open / active gallery slide)
 */
export default function HangFrameVideo({
  videoRef,
  className = "",
  src,
  prefetch = false,
  autoPlayMuted = false,
}) {
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const internalRef = useRef(null);
  const resolved = resolveHardprintVideoSrc(src);

  const isAbsoluteFill = className.includes("absolute");

  const setRefs = useCallback(
    (node) => {
      internalRef.current = node;
      if (typeof videoRef === "function") videoRef(node);
      else if (videoRef) videoRef.current = node;
    },
    [videoRef]
  );

  useEffect(() => {
    const el = internalRef.current;
    if (!el || !prefetch) return;
    el.preload = "auto";
    el.load();
  }, [prefetch, resolved]);

  useEffect(() => {
    if (!autoPlayMuted || !prefetch) return;
    const el = internalRef.current;
    if (!el) return;
    el.muted = true;
    const tryPlay = () => {
      el.play()
        .then(() => setPlaying(true))
        .catch(() => {});
    };
    if (el.readyState >= 2) tryPlay();
    else el.addEventListener("loadeddata", tryPlay, { once: true });
    return () => el.removeEventListener("loadeddata", tryPlay);
  }, [autoPlayMuted, prefetch, resolved]);

  const startPlayback = useCallback(() => {
    const el = internalRef.current;
    if (!el || !resolved) return;
    el.preload = "auto";
    if (el.readyState < 2) el.load();
    el.play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(true));
  }, [resolved]);

  if (!resolved) {
    return <VideoLoadError sampleSrc="" className={className} />;
  }

  if (failed) {
    return <VideoLoadError sampleSrc={resolved} className={className} />;
  }

  const videoEl = (
    <video
      ref={setRefs}
      src={resolved}
      className={isAbsoluteFill ? className : "absolute inset-0 h-full w-full object-cover bg-black"}
      controls={playing}
      playsInline
      muted={autoPlayMuted || undefined}
      preload={prefetch ? "auto" : "metadata"}
      onPlay={() => setPlaying(true)}
      onError={() => setFailed(true)}
    />
  );

  const playOverlay = !playing ? (
    <button
      type="button"
      className="absolute inset-0 z-10 flex items-center justify-center bg-black/25 transition hover:bg-black/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      aria-label="Play hang tutorial"
      onPointerDown={(e) => {
        e.preventDefault();
        startPlayback();
      }}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-black shadow-lg">
        <svg className="h-7 w-7 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path d="M8 5v14l11-7z" />
        </svg>
      </span>
    </button>
  ) : null;

  if (isAbsoluteFill) {
    return (
      <div className="absolute inset-0">
        {videoEl}
        {playOverlay}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {videoEl}
      {playOverlay}
    </div>
  );
}