/** Shared “browse by type” strip — default, dark premium, or Glow in Dark neon. */

export function browseStripWrapClass({ onDarkPage = false, glowNeon = false } = {}) {
  if (glowNeon) {
    return [
      "mx-4 sm:mx-6 lg:mx-8 rounded-2xl border-2 border-[#39ff14]/85 bg-black px-3 py-3",
      "shadow-[0_0_22px_rgba(57,255,20,0.45),0_0_48px_rgba(57,255,20,0.12),inset_0_0_28px_rgba(57,255,20,0.06)]",
    ].join(" ");
  }
  if (onDarkPage) {
    return "mx-4 sm:mx-6 lg:mx-8 rounded-2xl border-2 border-zinc-500/70 bg-zinc-900/85 px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]";
  }
  return "mx-4 sm:mx-6 lg:mx-8 rounded-2xl border-2 border-slate-300 bg-[#e4e8f3] px-3 py-3 shadow-[0_2px_10px_rgba(44,51,61,0.1)]";
}

export function browseStripLabelClass({ onDarkPage = false, glowNeon = false } = {}) {
  if (glowNeon) {
    return "text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-[#39ff14]/75 mb-2 px-1";
  }
  if (onDarkPage) {
    return "text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-white/55 mb-2 px-1";
  }
  return "text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 mb-2 px-1";
}

export function browseIconRingClass(isActive, { onDarkPage = false, glowNeon = false } = {}) {
  if (glowNeon) {
    if (isActive) {
      return [
        "scale-105 ring-2 ring-[#39ff14] ring-offset-2 ring-offset-black",
        "shadow-[0_0_18px_rgba(57,255,20,0.9),0_0_32px_rgba(57,255,20,0.35)]",
      ].join(" ");
    }
    return "ring-2 ring-[#39ff14]/60 shadow-[0_0_12px_rgba(57,255,20,0.45),0_0_24px_rgba(57,255,20,0.15)]";
  }
  if (isActive) {
    return onDarkPage
      ? "scale-105 ring-2 ring-white/85 ring-offset-2 ring-offset-[#0a0a0a]"
      : "scale-105 ring-2 ring-slate-800 ring-offset-2 ring-offset-[#e4e8f3]";
  }
  return onDarkPage ? "ring-2 ring-white/30" : "ring-2 ring-slate-300";
}

export function browseNameClasses(isActive, { onDarkPage = false, glowNeon = false } = {}) {
  if (glowNeon) {
    return isActive
      ? "font-bold text-white"
      : "font-medium text-white/85 group-hover:text-white";
  }
  if (onDarkPage) {
    return isActive
      ? "font-bold text-white"
      : "font-medium text-zinc-300 group-hover:text-white";
  }
  return isActive
    ? "font-bold text-slate-900"
    : "font-medium text-slate-600 group-hover:text-slate-900";
}

export function browseUnderlineClasses(isActive, { onDarkPage = false, glowNeon = false } = {}) {
  if (isActive) {
    if (glowNeon) return "w-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.6)]";
    return onDarkPage ? "w-full bg-white" : "w-full bg-slate-900";
  }
  if (glowNeon) {
    return "w-0 bg-transparent group-hover:w-4 group-hover:bg-[#39ff14]/40";
  }
  return onDarkPage
    ? "w-0 bg-transparent group-hover:w-4 group-hover:bg-white/35"
    : "w-0 bg-transparent group-hover:w-4 group-hover:bg-slate-300";
}

/** Skeleton ring while loading (Glow in Dark strip). */
export function browseSkeletonRingClass({ onDarkPage = false, glowNeon = false } = {}) {
  if (glowNeon) return "bg-zinc-900/80 ring-2 ring-[#39ff14]/40 shadow-[0_0_10px_rgba(57,255,20,0.25)]";
  if (onDarkPage) return "bg-zinc-800/60 ring-2 ring-zinc-700";
  return "bg-slate-200/60 ring-2 ring-slate-300";
}