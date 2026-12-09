/** Shared “browse by type” strip — default, dark premium, Glow in Dark neon, or Magic Jewellery pink glow. */

function stripOpts({ onDarkPage = false, glowNeon = false, pinkGlow = false } = {}) {
  return { onDarkPage, glowNeon, pinkGlow };
}

export function browseStripWrapClass(opts = {}) {
  const { onDarkPage, glowNeon, pinkGlow } = stripOpts(opts);
  if (pinkGlow) {
    return [
      "mx-4 sm:mx-6 lg:mx-8 rounded-2xl border-2 border-pink-300/70 bg-white/95 px-3 py-3",
      "shadow-[0_0_20px_rgba(244,114,182,0.35),0_0_44px_rgba(251,207,232,0.45),inset_0_0_24px_rgba(253,242,248,0.9)]",
    ].join(" ");
  }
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

export function browseStripLabelClass(opts = {}) {
  const { onDarkPage, glowNeon, pinkGlow } = stripOpts(opts);
  if (pinkGlow) {
    return "text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-pink-500/80 mb-2 px-1";
  }
  if (glowNeon) {
    return "text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-[#39ff14]/75 mb-2 px-1";
  }
  if (onDarkPage) {
    return "text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-white/55 mb-2 px-1";
  }
  return "text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 mb-2 px-1";
}

export function browseIconRingClass(isActive, opts = {}) {
  const { onDarkPage, glowNeon, pinkGlow } = stripOpts(opts);
  if (pinkGlow) {
    if (isActive) {
      return [
        "scale-105 ring-2 ring-pink-400 ring-offset-2 ring-offset-white",
        "shadow-[0_0_16px_rgba(244,114,182,0.65),0_0_28px_rgba(251,207,232,0.75)]",
      ].join(" ");
    }
    return "ring-2 ring-pink-300/80 shadow-[0_0_12px_rgba(244,114,182,0.4),0_0_22px_rgba(251,207,232,0.55)]";
  }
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

export function browseNameClasses(isActive, opts = {}) {
  const { onDarkPage, glowNeon, pinkGlow } = stripOpts(opts);
  if (pinkGlow) {
    return isActive
      ? "font-bold text-pink-700"
      : "font-medium text-slate-600 group-hover:text-pink-600";
  }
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

export function browseUnderlineClasses(isActive, opts = {}) {
  const { onDarkPage, glowNeon, pinkGlow } = stripOpts(opts);
  if (isActive) {
    if (pinkGlow) return "w-full bg-pink-400 shadow-[0_0_10px_rgba(251,207,232,0.9)]";
    if (glowNeon) return "w-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.6)]";
    return onDarkPage ? "w-full bg-white" : "w-full bg-slate-900";
  }
  if (pinkGlow) {
    return "w-0 bg-transparent group-hover:w-4 group-hover:bg-pink-300/45";
  }
  if (glowNeon) {
    return "w-0 bg-transparent group-hover:w-4 group-hover:bg-[#39ff14]/40";
  }
  return onDarkPage
    ? "w-0 bg-transparent group-hover:w-4 group-hover:bg-white/35"
    : "w-0 bg-transparent group-hover:w-4 group-hover:bg-slate-300";
}

/** Skeleton ring while loading (Glow in Dark strip). */
export function browseSkeletonRingClass(opts = {}) {
  const { onDarkPage, glowNeon, pinkGlow } = stripOpts(opts);
  if (pinkGlow) return "bg-rose-100/80 ring-2 ring-pink-300/70 shadow-[0_0_10px_rgba(244,114,182,0.35)]";
  if (glowNeon) return "bg-zinc-900/80 ring-2 ring-[#39ff14]/40 shadow-[0_0_10px_rgba(57,255,20,0.25)]";
  if (onDarkPage) return "bg-zinc-800/60 ring-2 ring-zinc-700";
  return "bg-slate-200/60 ring-2 ring-slate-300";
}