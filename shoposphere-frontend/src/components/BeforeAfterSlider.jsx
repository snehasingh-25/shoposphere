import { useState, useRef, useCallback, useEffect } from "react";

export default function BeforeAfterSlider({
  beforeImage,
  afterImage,
  productName = "Frame",
  beforeLabel = "Lights Off",
  afterLabel = "LED Glow",
  compact = false,
}) {
  const [sliderPos, setSliderPos] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [frameSize, setFrameSize] = useState({ w: 0, h: 0 });
  const containerRef = useRef(null);
  const rafRef = useRef(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () =>
      setFrameSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const applyPosition = useCallback((clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    const percent = Math.min(100, Math.max(0, (x / rect.width) * 100));
    setSliderPos(percent);
  }, []);

  const onHandlePointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    draggingRef.current = true;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    applyPosition(e.clientX);
  };

  const onHandlePointerMove = (e) => {
    if (!draggingRef.current) return;
    e.preventDefault();
    if (rafRef.current != null) return;
    const x = e.clientX;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      applyPosition(x);
    });
  };

  const onHandlePointerUp = (e) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  if (!beforeImage || !afterImage) return null;

  const dividerStyle = {
    left: `${sliderPos}%`,
    transform: "translateX(-50%)",
    transition: isDragging ? "none" : "left 0.15s ease-out",
  };

  const beforeWrapStyle = {
    width: `${sliderPos}%`,
    transition: isDragging ? "none" : "width 0.15s ease-out",
  };

  return (
    <section
      className={
        compact
          ? "pt-2"
          : "rounded-3xl p-5 sm:p-8 border border-black/10 dark:border-white/10 bg-gradient-to-b from-neutral-50/80 to-neutral-100/60 dark:from-neutral-900/60 dark:to-neutral-950/80 backdrop-blur-xl"
      }
      aria-label="Before and After Image Comparison"
    >
      {!compact ? (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#5e5e5e] dark:text-neutral-400 block mb-1">
              Visual Experience
            </span>
            <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#1a1c1d] dark:text-white">
              Before &amp; After Illumination
            </h3>
            <p className="text-xs sm:text-sm text-[#5e5e5e] dark:text-neutral-400 mt-1 max-w-lg">
              Drag the center handle to compare room lighting with the LED backlight on vs off.
            </p>
          </div>

          <div className="flex items-center gap-1.5 self-start sm:self-auto bg-black/5 dark:bg-white/5 p-1 rounded-full border border-black/5 dark:border-white/10">
            {[
              { pos: 0, label: beforeLabel, active: sliderPos <= 5 },
              { pos: 50, label: "50/50", active: sliderPos > 20 && sliderPos < 80 },
              { pos: 100, label: afterLabel, active: sliderPos >= 95 },
            ].map(({ pos, label, active }) => (
              <button
                key={label}
                type="button"
                onClick={() => setSliderPos(pos)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  active
                    ? "bg-black text-white dark:bg-white dark:text-black shadow-xs"
                    : "text-neutral-600 dark:text-neutral-300 hover:text-black"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-1.5 mb-4 bg-black/5 p-1 rounded-full border border-black/5 w-fit mx-auto">
          {[
            { pos: 0, label: beforeLabel },
            { pos: 50, label: "50/50" },
            { pos: 100, label: afterLabel },
          ].map(({ pos, label }) => (
            <button
              key={label}
              type="button"
              onClick={() => setSliderPos(pos)}
              className="px-3 py-1 rounded-full text-xs font-semibold text-neutral-600 hover:text-black hover:bg-white/80 transition-colors"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="relative w-[90%] max-w-[min(100%,20.25rem)] mx-auto">
        <div
          ref={containerRef}
          className="relative w-full aspect-[4/5] max-h-[min(52vh,22.5rem)] rounded-2xl overflow-hidden shadow-2xl select-none border border-black/10 dark:border-white/10 bg-neutral-950"
        >
          <img
            src={afterImage}
            alt={`${productName} - ${afterLabel}`}
            className="absolute inset-0 w-full h-full object-contain object-center pointer-events-none"
            loading="lazy"
            draggable={false}
          />

          <div
            className="absolute inset-y-0 left-0 z-[1] overflow-hidden pointer-events-none"
            style={beforeWrapStyle}
          >
            <img
              src={beforeImage}
              alt={`${productName} - ${beforeLabel}`}
              className="absolute top-0 left-0 pointer-events-none object-contain object-center"
              style={{
                width: frameSize.w > 0 ? frameSize.w : "100%",
                height: frameSize.h > 0 ? frameSize.h : "100%",
                maxWidth: "none",
              }}
              loading="lazy"
              draggable={false}
            />
          </div>

          <div className="absolute top-3 left-3 z-10 pointer-events-none flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-black/60 text-white backdrop-blur-md border border-white/20 shadow-md">
            <span className="w-2 h-2 rounded-full bg-slate-400" />
            <span>{beforeLabel}</span>
          </div>

          <div className="absolute top-3 right-3 z-10 pointer-events-none flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-500/90 text-white backdrop-blur-md border border-amber-300/40 shadow-md">
            <span className="w-2 h-2 rounded-full bg-yellow-200 animate-pulse" />
            <span>{afterLabel}</span>
          </div>

          <div className="absolute top-0 bottom-0 z-20" style={dividerStyle}>
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0.5 bg-white shadow-[0_0_14px_rgba(0,0,0,0.8)] pointer-events-none" />

            <button
              type="button"
              aria-label="Drag to compare before and after"
              onPointerDown={onHandlePointerDown}
              onPointerMove={onHandlePointerMove}
              onPointerUp={onHandlePointerUp}
              onPointerCancel={onHandlePointerUp}
              className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white text-neutral-900 shadow-[0_8px_24px_rgba(0,0,0,0.35)] border-2 border-white flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing active:scale-105 ${
                isDragging ? "scale-105 ring-4 ring-white/40" : ""
              }`}
            >
              <svg
                className="w-5 h-5 text-neutral-800 pointer-events-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <polyline points="8 17 3 12 8 7" />
                <polyline points="16 7 21 12 16 17" />
              </svg>
            </button>
          </div>
        </div>

        <p className="mt-3 text-center text-xs text-[#5e5e5e] dark:text-neutral-400 font-medium">
          Drag the center handle — the rest of the page scrolls normally.
        </p>
      </div>
    </section>
  );
}