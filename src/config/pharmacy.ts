/**
 * Pharmacy details shown across the site.
 *
 * TODO(client): values marked "CONFIRM" must be verified with the pharmacy
 * (requirements §15 "Requirements to Confirm Before Development").
 * Booking hours are enforced server-side from the "Settings" sheet; these
 * values are for display only and should be kept in sync.
 */
export const pharmacy = {
  name: "Renew Toronto Pharmacy",
  shortName: "Renew Pharmacy",
  tagline: "Your neighbourhood pharmacy, renewed.",
  phone: "416-900-3851",
  phoneHref: "tel:+14169003851",
  fax: "", // CONFIRM
  email: "", // CONFIRM — leave empty to hide
  address: {
    street: "Address to be confirmed", // CONFIRM
    city: "Toronto",
    province: "ON",
    postalCode: "", // CONFIRM
    country: "CA",
  },
  /** Google Maps search/directions query. CONFIRM once address is final. */
  mapsQuery: "Renew Toronto Pharmacy, Toronto, ON",
  timeZone: "America/Toronto",
  /** Display hours (CONFIRM). 24h "HH:mm" strings; null = closed. */
  hours: [
    { day: "Monday", open: "09:00", close: "18:00" },
    { day: "Tuesday", open: "09:00", close: "18:00" },
    { day: "Wednesday", open: "09:00", close: "18:00" },
    { day: "Thursday", open: "09:00", close: "18:00" },
    { day: "Friday", open: "09:00", close: "18:00" },
    { day: "Saturday", open: "10:00", close: "16:00" },
    { day: "Sunday", open: null, close: null },
  ] as { day: string; open: string | null; close: string | null }[],
} as const;

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://renewtorontopharmacy.ca").replace(/\/$/, "");

export function formatHour(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function fullAddress(): string {
  const a = pharmacy.address;
  return [a.street, a.city, [a.province, a.postalCode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}
