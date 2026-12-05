import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const DEFAULT_PLACEMENT = { x: 0, y: 0, scale: 1 };

function clampPlacement(next, minScale = 0.35, maxScale = 3) {
  return {
    x: next.x,
    y: next.y,
    scale: Math.min(maxScale, Math.max(minScale, next.scale)),
  };
}

/** Printable inset (%) — tall slot on wide banners, classic opening on portrait frames */
function printWindowStyle(aspectRatio) {
  const wide = aspectRatio > 1.15;
  if (wide) {
    return { left: "30%", top: "6%", width: "40%", height: "88%" };
  }
  if (aspectRatio < 0.85) {
    return { left: "14%", top: "12%", width: "72%", height: "52%" };
  }
  return { left: "18%", top: "14%", width: "64%", height: "58%" };
}

/**
 * Drag + pinch/wheel zoom for customer photo inside frame print area.
 */
export default function FramePhotoEditor({
  imageUrl,
  frameImageUrl,
  placement,
  onPlacementChange,
  customText = "",
  editMode = true,
  className = "",
}) {
  const areaRef = useRef(null);
  const dragRef = useRef(null);
  const [local, setLocal] = useState(placement || DEFAULT_PLACEMENT);
  const [frameAspect, setFrameAspect] = useState(4 / 5);

  useEffect(() => {
    setLocal(placement || DEFAULT_PLACEMENT);
  }, [placement, imageUrl]);

  useEffect(() => {
    setFrameAspect(4 / 5);
  }, [frameImageUrl]);

  const printStyle = useMemo(() => printWindowStyle(frameAspect), [frameAspect]);

  const commit = useCallback(
    (next) => {
      const clamped = clampPlacement(next);
      setLocal(clamped);
      onPlacementChange?.(clamped);
    },
    [onPlacementChange]
  );

  const onPointerDown = (e) => {
    if (!editMode || !imageUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseX: local.x,
      baseY: local.y,
    };
  };

  const onPointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    commit({ ...local, x: drag.baseX + dx, y: drag.baseY + dy });
  };

  const onPointerUp = (e) => {
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) dragRef.current = null;
  };

  const onWheel = (e) => {
    if (!editMode || !imageUrl) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    commit({ ...local, scale: local.scale + delta });
  };

  const onFrameImgLoad = (e) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth > 0 && naturalHeight > 0) {
      setFrameAspect(naturalWidth / naturalHeight);
    }
  };

  return (
    <div className={`w-full flex justify-center ${className}`}>
      <div
        ref={areaRef}
        className="relative mx-auto h-[min(42vh,340px)] w-auto max-w-full overflow-hidden rounded-xl border border-black/10 bg-neutral-900/5 select-none"
        style={{ aspectRatio: String(frameAspect) }}
      >
        <img
          src={frameImageUrl}
          alt=""
          onLoad={onFrameImgLoad}
          className="absolute inset-0 h-full w-full object-cover pointer-events-none"
          draggable={false}
        />

        <div
          className="absolute overflow-hidden rounded-sm border-2 border-dashed border-amber-400/90 bg-black/10"
          style={printStyle}
        >
          {imageUrl ? (
            <div
              className={`absolute inset-0 touch-none ${editMode ? "cursor-grab active:cursor-grabbing" : ""}`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onWheel={onWheel}
            >
              <img
                src={imageUrl}
                alt="Your upload"
                draggable={false}
                className="absolute left-1/2 top-1/2 max-w-none origin-center pointer-events-none"
                style={{
                  transform: `translate(calc(-50% + ${local.x}px), calc(-50% + ${local.y}px)) scale(${local.scale})`,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />
              {editMode ? (
                <>
                  <div className="pointer-events-none absolute inset-0 ring-2 ring-amber-500/90" aria-hidden />
                  <span className="pointer-events-none absolute -top-3 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-sm bg-amber-500" />
                </>
              ) : null}
            </div>
          ) : (
            <div className="absolute inset-0 grid place-items-center px-2 text-center text-[10px] font-medium leading-tight text-white drop-shadow-md">
              Upload a photo
            </div>
          )}

          {customText?.trim() ? (
            <div className="pointer-events-none absolute bottom-1 left-0 right-0 px-1 text-center">
              <span className="inline-block max-w-full truncate rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                {customText.trim()}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}