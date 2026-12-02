/** Shared “browse by type” strip — rounded border only (no glow/neon). */

export function browseStripWrapClass({ onDarkPage = false } = {}) {
  if (onDarkPage) {
    return "mx-4 sm:mx-6 lg:mx-8 rounded-2xl border-2 border-zinc-500/70 bg-zinc-900/85 px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]";
  }
  return "mx-4 sm:mx-6 lg:mx-8 rounded-2xl border-2 border-slate-300 bg-[#e4e8f3] px-3 py-3 shadow-[0_2px_10px_rgba(44,51,61,0.1)]";
}

export function browseStripLabelClass({ onDarkPage = false } = {}) {
  if (onDarkPage) {
    return "text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-white/55 mb-2 px-1";
  }
  return "text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 mb-2 px-1";
}

export function browseIconRingClass(isActive, { onDarkPage = false } = {}) {
  if (isActive) {
    return onDarkPage
      ? "scale-105 ring-2 ring-white/85 ring-offset-2 ring-offset-[#0a0a0a]"
      : "scale-105 ring-2 ring-slate-800 ring-offset-2 ring-offset-[#e4e8f3]";
  }
  return onDarkPage ? "ring-2 ring-white/30" : "ring-2 ring-slate-300";
}

export function browseNameClasses(isActive, { onDarkPage = false } = {}) {
  if (onDarkPage) {
    return isActive
      ? "font-bold text-white"
      : "font-medium text-zinc-300 group-hover:text-white";
  }
  return isActive
    ? "font-bold text-slate-900"
    : "font-medium text-slate-600 group-hover:text-slate-900";
}

export function browseUnderlineClasses(isActive, { onDarkPage = false } = {}) {
  if (isActive) {
    return onDarkPage ? "w-full bg-white" : "w-full bg-slate-900";
  }
  return onDarkPage
    ? "w-0 bg-transparent group-hover:w-4 group-hover:bg-white/35"
    : "w-0 bg-transparent group-hover:w-4 group-hover:bg-slate-300";
}