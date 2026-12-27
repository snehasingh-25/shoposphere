import { useCallback, useEffect, useRef, useState } from "react";

const MIN_SCALE = 1;
const MAX_SCALE = 3.5;
const WHEEL_STEP = 0.15;

/**
 * Fullscreen image viewer with pan + wheel/pinch zoom.
 */
export default function ProductImageLightbox({ src, srcSet, sizes, alt, onClose }) {
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef({ active: false, startX: 0, startY: 0, panX: 0, panY: 0 });
  const pinchRef = useRef({ active: false, startDist: 0, startScale: 1 });
  const containerRef = useRef(null);

  const clampScale = (s) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const onWheel = useCallback((e) => {
    e.preventDefault();
    const dir = e.deltaY > 0 ? -1 : 1;
    setScale((prev) => {
      const next = clampScale(prev + dir * WHEEL_STEP);
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onWheel]);

  const onPointerDown = (e) => {
    if (scale <= 1) return;
    if (e.button > 0) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d.active || e.pointerId !== d.pointerId) return;
    setPan({
      x: d.panX + (e.clientX - d.startX),
      y: d.panY + (e.clientY - d.startY),
    });
  };

  const onPointerUp = (e) => {
    if (dragRef.current.pointerId === e.pointerId) dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const touchDistance = (touches) => {
    if (touches.length < 2) return 0;
    const a = touches[0];
    const b = touches[1];
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };

  const onTouchStart = (e) => {
    if (e.touches.length === 2) {
      pinchRef.current = {
        active: true,
        startDist: touchDistance(e.touches),
        startScale: scale,
      };
    }
  };

  const onTouchMove = (e) => {
    if (!pinchRef.current.active || e.touches.length < 2) return;
    const dist = touchDistance(e.touches);
    if (pinchRef.current.startDist <= 0) return;
    e.preventDefault();
    const ratio = dist / pinchRef.current.startDist;
    const next = clampScale(pinchRef.current.startScale * ratio);
    setScale(next);
    if (next <= 1) setPan({ x: 0, y: 0 });
  };

  const onTouchEnd = () => {
    pinchRef.current.active = false;
  };

  const zoomIn = () =>
    setScale((prev) => clampScale(prev + 0.35));
  const zoomOut = () =>
    setScale((prev) => {
      const next = clampScale(prev - 0.35);
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  const resetZoom = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col bg-black/92 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Zoomed product image"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white">
        <p className="text-sm font-medium truncate opacity-90">{alt}</p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={zoomOut}
            className="h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 text-lg font-bold"
            aria-label="Zoom out"
          >
            −
          </button>
          <button
            type="button"
            onClick={resetZoom}
            className="px-3 h-10 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold tabular-nums min-w-[3.5rem]"
            aria-label="Reset zoom"
          >
            {Math.round(scale * 100)}%
          </button>
          <button
            type="button"
            onClick={zoomIn}
            className="h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 text-lg font-bold"
            aria-label="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
            aria-label="Close"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="flex-1 min-h-0 flex items-center justify-center overflow-hidden touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{ cursor: scale > 1 ? "grab" : "zoom-in" }}
      >
        <img
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          alt={alt}
          draggable={false}
          className="max-h-[85vh] max-w-[min(96vw,1200px)] w-auto h-auto object-contain select-none will-change-transform"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transition: dragRef.current.active || pinchRef.current.active ? "none" : "transform 0.12s ease-out",
          }}
          onDoubleClick={resetZoom}
        />
      </div>

      <p className="shrink-0 pb-4 text-center text-[11px] text-white/50 px-4">
        Scroll or pinch to zoom · Drag to pan when zoomed · Esc to close
      </p>
    </div>
  );
}