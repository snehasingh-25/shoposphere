/** Public business / owner contact (footer, contact page, WhatsApp). */

export const OWNER_NAME = "Yash Maheshwari";

export const CONTACT_EMAIL = "descko.in@gmail.com";

export const CONTACT_PHONE_DISPLAY = "63778 02798";

/** E.164 with + */
export const CONTACT_PHONE_E164 = "+916377802798";

/** wa.me digits only (91 + 10-digit mobile) */
export const WHATSAPP_WA_ME_NUMBER = "916377802798";

export const CONTACT_ADDRESS_TITLE = "Bhilwara Furniture House";

export const CONTACT_ADDRESS_LINE =
  "Near Sitaram Ji Ki Bawri, Bhilwara, 311001 – Rajasthan";

/** Shorter line for footer / compact UI */
export const CONTACT_ADDRESS_SHORT =
  "Near Sitaram Ji Ki Bawri, Bhilwara, Rajasthan 311001";

/** Search query for embedded map preview (same place as CONTACT_MAPS_URL) */
export const CONTACT_MAP_EMBED_QUERY =
  "Bhilwara Furniture House Near Sitaram Ji Ki Bawri Bhilwara Rajasthan 311001";

/** Official Google Maps place link (shop location) */
export const CONTACT_MAPS_URL = "https://maps.app.goo.gl/4aFmVdSAikh5gZJa7";

export function buildWhatsAppUrl(text = "Hello! I need assistance with Descko.") {
  return `https://wa.me/${WHATSAPP_WA_ME_NUMBER}?text=${encodeURIComponent(text)}`;
}