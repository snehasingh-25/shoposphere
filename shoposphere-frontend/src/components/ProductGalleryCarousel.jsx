import { useCallback, useEffect, useRef } from "react";
import { getImageSrc, getImageSrcSet, getImageSizes } from "../utils/imageUrl";
import HangFrameVideo from "./HangFrameVideo";
import { initializeInstagramEmbeds } from "../utils/instagramEmbed";

const SWIPE_THRESHOLD_PX = 36;
const TRANSITION_MS = 260;

function slideAspectStyle(item) {
  if (!item) return { paddingBottom: "100%" };
  if (item.type === "instagram") return { paddingBottom: "125%" };
  if (item.type === "video" && item.isHardprint) return null;
  if (item.type === "video") return { paddingBottom: "56.25%" };
  return { paddingBottom: "100%" };
}

function slideFrameClass(item) {
  if (item?.type === "video" && item.isHardprint) {
    return "relative w-full max-w-[min(100%,22rem)] mx-auto aspect-[9/16]";
  }
  return "relative w-full";
}

function GallerySlideContent({
  item,
  productName,
  isActive,
  galleryVideoRef,
  hardprintPrefetch,
  instagramUrl,
}) {
  if (!item) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-[#eee]">
        <img src="/descko-logo.png" alt="" className="h-12 w-auto object-contain opacity-40" />
      </div>
    );
  }

  if (item.type === "instagram") {
    if (!isActive) {
      return <div className="absolute inset-0 bg-gray-100" aria-hidden />;
    }
    return (
      <div
        className="absolute inset-0 w-full h-full overflow-auto bg-gray-50 flex items-center justify-center p-4"
        dangerouslySetInnerHTML={{
          __html: `
            <blockquote
              class="instagram-media"
              data-instgrm-permalink="${instagramUrl}/?utm_source=ig_embed&utm_campaign=loading"
              data-instgrm-version="14"
              style="
                background:#FFF;
                border:0;
                border-radius:3px;
                box-shadow:0 0 1px 0 rgba(0,0,0,0.5),0 1px 10px 0 rgba(0,0,0,0.15);
                margin: 1px auto;
                max-width:540px;
                min-width:326px;
                padding:0;
                width:99.375%;
              "
            ></blockquote>
          `,
        }}
      />
    );
  }

  if (item.type === "video") {
    if (item.isHardprint) {
      return (
        <HangFrameVideo
          videoRef={isActive ? galleryVideoRef : undefined}
          src={item.url}
          prefetch={hardprintPrefetch && isActive}
          className="absolute inset-0 w-full h-full bg-black object-cover"
        />
      );
    }
    return (
      <video
        ref={isActive ? galleryVideoRef : undefined}
        src={item.url}
        className="absolute inset-0 w-full h-full bg-black object-contain"
        controls={isActive}
        autoPlay={isActive}
        muted
        loop
        playsInline
        preload={isActive ? "auto" : "metadata"}
      />
    );
  }

  return (
    <img
      src={getImageSrc(item.meta || item.url, "large")}
      srcSet={getImageSrcSet(item.meta)}
      sizes={getImageSizes("gallery-main")}
      alt={productName}
      className="absolute inset-0 w-full h-full object-cover pointer-events-none"
      decoding="async"
      loading={isActive ? "eager" : "lazy"}
      draggable={false}
    />
  );
}

export default function ProductGalleryCarousel({
  media,
  activeIndex,
  onActiveIndexChange,
  productName,
  galleryVideoRef,
  hardprintPrefetch,
  overlay = null,
}) {
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const dragRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    locked: false,
  });
  const rafRef = useRef(0);

  const applyTransform = useCallback((index, offsetPx, animate) => {
    const track = trackRef.current;
    const viewport = viewportRef.current;
    if (!track || !viewport) return;
    const w = viewport.offsetWidth || 1;
    track.style.transition = animate
      ? `transform ${TRANSITION_MS}ms cubic-bezier(0.25, 0.46, 0.45, 0.94)`
      : "none";
    track.style.transform = `translate3d(${-index * w + offsetPx}px, 0, 0)`;
  }, []);

  useEffect(() => {
    applyTransform(activeIndex, 0, true);
  }, [activeIndex, media.length, applyTransform]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!dragRef.current.active) applyTransform(activeIndex, 0, false);
    });
    ro.observe(viewport);
    return () => ro.disconnect();
  }, [activeIndex, applyTransform]);

  useEffect(() => {
    media.forEach((item) => {
      if (item.type !== "image") return;
      const img = new Image();
      img.decoding = "async";
      img.src = getImageSrc(item.meta || item.url, "large");
    });
  }, [media]);

  useEffect(() => {
    const item = media[activeIndex];
    if (item?.type !== "instagram") return;
    const t = setTimeout(() => initializeInstagramEmbeds(), 200);
    return () => clearTimeout(t);
  }, [activeIndex, media]);

  const endDrag = useCallback(
    (clientX, clientY) => {
      const d = dragRef.current;
      if (!d.active) return;
      d.active = false;
      d.pointerId = null;

      const deltaX = clientX - d.startX;
      const deltaY = clientY - d.startY;
      let next = activeIndex;

      if (media.length > 1 && Math.abs(deltaX) >= SWIPE_THRESHOLD_PX && Math.abs(deltaX) > Math.abs(deltaY)) {
        if (deltaX < 0 && activeIndex < media.length - 1) next = activeIndex + 1;
        if (deltaX > 0 && activeIndex > 0) next = activeIndex - 1;
      }

      if (next !== activeIndex) onActiveIndexChange(next);
      else applyTransform(activeIndex, 0, true);
    },
    [activeIndex, applyTransform, media.length, onActiveIndexChange]
  );

  const onPointerDown = (e) => {
    if (media.length <= 1 || e.button > 0) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      locked: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    applyTransform(activeIndex, 0, false);
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d.active || e.pointerId !== d.pointerId) return;

    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;

    if (!d.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        d.active = false;
        d.pointerId = null;
        applyTransform(activeIndex, 0, true);
        return;
      }
      d.locked = true;
    }

    e.preventDefault();

    let resisted = dx;
    if (activeIndex <= 0 && dx > 0) resisted = dx * 0.35;
    if (activeIndex >= media.length - 1 && dx < 0) resisted = dx * 0.35;

    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      applyTransform(activeIndex, resisted, false);
      rafRef.current = 0;
    });
  };

  const releasePointer = (e) => {
    if (dragRef.current.pointerId === e.pointerId) {
      endDrag(e.clientX, e.clientY);
    }
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  if (!media.length) return null;

  const activeItem = media[activeIndex] || media[0];
  const outerFrameClass = slideFrameClass(activeItem);
  const outerAspect = slideAspectStyle(activeItem);

  return (
    <div
      ref={viewportRef}
      className="relative rounded-2xl overflow-hidden bg-[#f3f3f5] editorial-pdp-shadow border border-black/6 touch-pan-y select-none"
      style={{ touchAction: "pan-y" }}
      role="region"
      aria-label="Product gallery. Swipe left or right to change photo."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={releasePointer}
      onPointerCancel={(e) => {
        dragRef.current.active = false;
        dragRef.current.pointerId = null;
        applyTransform(activeIndex, 0, true);
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
    >
      <div className={outerFrameClass} style={outerAspect || undefined}>
        <div
          ref={trackRef}
          className="absolute inset-0 flex will-change-transform"
          style={{ width: `${media.length * 100}%` }}
        >
          {media.map((item, i) => {
            const near = Math.abs(i - activeIndex) <= 1;
            return (
              <div
                key={`${item.type}-${item.url}-${i}`}
                className="relative h-full shrink-0"
                style={{ width: `${100 / media.length}%` }}
                aria-hidden={i !== activeIndex}
              >
                {(item.type === "image" || near) && (
                  <GallerySlideContent
                    item={item}
                    productName={productName}
                    isActive={i === activeIndex}
                    galleryVideoRef={galleryVideoRef}
                    hardprintPrefetch={hardprintPrefetch}
                    instagramUrl={item.type === "instagram" ? item.url : null}
                  />
                )}
              </div>
            );
          })}
        </div>
        {overlay ? (
          <div className="absolute inset-0 z-10 pointer-events-none">{overlay}</div>
        ) : null}
      </div>
    </div>
  );
}