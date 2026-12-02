import { useEffect, useLayoutEffect, useRef, useState } from "react";

export default function AccordionSection({
  title,
  defaultOpen = false,
  id,
  children,
  /** When true, children mount only after first expand (saves heavy assets e.g. video). */
  deferMountUntilOpen = false,
  onOpenChange,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [hasMountedBody, setHasMountedBody] = useState(defaultOpen || !deferMountUntilOpen);
  const bodyRef = useRef(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (open && deferMountUntilOpen) setHasMountedBody(true);
  }, [open, deferMountUntilOpen]);

  const measure = () => {
    const el = bodyRef.current;
    if (el) setHeight(el.scrollHeight);
  };

  useLayoutEffect(() => {
    if (open) measure();
  }, [open]);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    measure();
    const mo = new ResizeObserver(measure);
    mo.observe(el);
    return () => mo.disconnect();
  }, [children]);

  return (
    <div id={id} className="border-b border-black/10 scroll-mt-28">
      <button
        type="button"
        onClick={() =>
          setOpen((prev) => {
            const next = !prev;
            onOpenChange?.(next);
            return next;
          })
        }
        aria-expanded={open}
        className="w-full flex items-center justify-between py-4 text-left group"
      >
        <span className="text-sm font-semibold uppercase tracking-widest text-[#1a1c1d] group-hover:text-black transition-colors">
          {title}
        </span>
        <svg
          className={`w-4 h-4 shrink-0 text-[#474747] transition-transform duration-300 ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      <div
        className="overflow-hidden transition-[max-height] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{ maxHeight: open ? `${height}px` : "0px" }}
        aria-hidden={!open}
      >
        <div ref={bodyRef} className="pb-6">
          {hasMountedBody ? children : null}
        </div>
      </div>
    </div>
  );
}
