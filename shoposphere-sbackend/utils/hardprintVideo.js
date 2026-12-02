export const ALLOWED_HARDPRINT_VIDEO_URLS = [
  "/videos/descko%2005.mp4",
  "/videos/descko%2009.mp4",
  "/videos/descko%2001.mp4",
  "/videos/descko%2002.mp4",
];

export const DEFAULT_HARDPRINT_VIDEO_URL = ALLOWED_HARDPRINT_VIDEO_URLS[0];

export function normalizeHardprintVideoUrl(input) {
  if (input == null || String(input).trim() === "") return null;
  const raw = String(input).trim();
  const decoded = (() => {
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  })();

  for (const allowed of ALLOWED_HARDPRINT_VIDEO_URLS) {
    const allowedDecoded = decodeURIComponent(allowed);
    if (raw === allowed || decoded === allowedDecoded) return allowed;
    if (raw.endsWith(allowed) || raw.includes(allowed)) return allowed;
  }

  return null;
}

export function hardprintFieldsFromRequest({ showHardprintVideo, hardprintVideoUrl, existingShow, existingUrl }) {
  const showFlag =
    showHardprintVideo !== undefined
      ? showHardprintVideo === "true" || showHardprintVideo === true
      : Boolean(existingShow);

  if (!showFlag) {
    return { showHardprintVideo: false, hardprintVideoUrl: null };
  }

  const url =
    normalizeHardprintVideoUrl(hardprintVideoUrl) ||
    normalizeHardprintVideoUrl(existingUrl) ||
    DEFAULT_HARDPRINT_VIDEO_URL;

  return { showHardprintVideo: true, hardprintVideoUrl: url };
}