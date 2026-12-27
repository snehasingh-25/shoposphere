import { useCallback, useEffect, useRef, useState } from "react";
import { getImageSrc, getImageSrcSet, getImageSizes } from "../utils/imageUrl";
import HangFrameVideo from "./HangFrameVideo";
import { initializeInstagramEmbeds } from "../utils/instagramEmbed";
import ProductImageLightbox from "./ProductImageLightbox";

const SWIPE_THRESHOLD_PX = 36;
const TRANSITION_MS = 260;

function GallerySlideContent({
  item,
  productName,
  isActive,
  galleryVideoRef,
  instagramUrl,
  onOpenZoom,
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
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          <HangFrameVideo
            videoRef={isActive ? galleryVideoRef : undefined}
            src={item.url}
            prefetch={isActive}
            autoPlayMuted={isActive}
            className="h-full w-auto max-h-full max-w-full aspect-[9/16] bg-black"
          />
        </div>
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

  const largeSrc = getImageSrc(item.meta || item.url, "large");
  const zoomSrc = getImageSrc(item.meta || item.url, "original");
  const srcSet = getImageSrcSet(item.meta);

  return (
    <div className="absolute inset-0 group/gallery-img">
      <img
        src={largeSrc}
        srcSet={srcSet}
        sizes={getImageSizes("gallery-main")}
        alt={productName}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        decoding="async"
        loading={isActive ? "eager" : "lazy"}
        draggable={false}
      />
      {isActive && onOpenZoom ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenZoom({
              src: zoomSrc,
              srcSet,
              sizes: getImageSizes("gallery-main"),
              alt: productName,
            });
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 rounded-full bg-black/55 text-white px-3 py-2 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm border border-white/15 opacity-90 hover:opacity-100 hover:bg-black/70 transition-all shadow-lg pointer-events-auto md:opacity-0 md:group-hover/gallery-img:opacity-100 focus:opacity-100"
          aria-label="Zoom product image"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="M21 21l-4.35-4.35M11 8v6M8 11h6" />
          </svg>
          Zoom
        </button>
      ) : null}
    </div>
  );
}

export default function ProductGalleryCarousel({
  media,
  activeIndex,
  onActiveIndexChange,
  productName,
  galleryVideoRef,
  overlay = null,
}) {
  const [lightbox, setLightbox] = useState(null);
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
    if (e.target.closest("button, video, a, input, textarea, label, [data-gallery-zoom-btn]")) return;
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

  const slideWidthPercent = 100 / media.length;

  return (
    <div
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
      <div ref={viewportRef} className="relative w-full aspect-square">
        <div
          ref={trackRef}
          className="absolute inset-0 flex h-full will-change-transform"
          style={{ width: `${media.length * 100}%` }}
        >
          {media.map((item, i) => {
            const near = Math.abs(i - activeIndex) <= 1;
            const mountSlide = item.type === "image" || item.isHardprint || near;
            return (
              <div
                key={`${item.type}-${item.url}-${i}`}
                className="relative h-full shrink-0"
                style={{ width: `${slideWidthPercent}%` }}
                aria-hidden={i !== activeIndex}
              >
                {mountSlide ? (
                  <GallerySlideContent
                    item={item}
                    productName={productName}
                    isActive={i === activeIndex}
                    galleryVideoRef={galleryVideoRef}
                    instagramUrl={item.type === "instagram" ? item.url : null}
                    onOpenZoom={item.type === "image" ? setLightbox : undefined}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
        {overlay ? (
          <div className="absolute inset-0 z-10 pointer-events-none">{overlay}</div>
        ) : null}
      </div>

      {lightbox ? (
        <ProductImageLightbox
          src={lightbox.src}
          srcSet={lightbox.srcSet}
          sizes={lightbox.sizes}
          alt={lightbox.alt}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </div>
  );
}