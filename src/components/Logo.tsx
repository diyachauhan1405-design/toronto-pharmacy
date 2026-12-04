import { pharmacy } from "@/config/pharmacy";

/** Placeholder wordmark — replace with the supplied logo file (public/logo.svg). */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="size-9 shrink-0" aria-hidden>
        <rect width="64" height="64" rx="16" fill={light ? "#fff" : "#1e5a52"} />
        <path d="M27 16h10v11h11v10H37v11H27V37H16V27h11z" fill={light ? "#1e5a52" : "#fff"} />
      </svg>
      <span className="leading-tight">
        <span className={`block font-display text-[1.15rem] font-semibold tracking-tight ${light ? "text-white" : "text-brand-900"}`}>
          Renew Toronto
        </span>
        <span className={`block text-[0.7rem] font-semibold uppercase tracking-[0.18em] ${light ? "text-brand-200" : "text-brand-500"}`}>
          Pharmacy
        </span>
      </span>
      <span className="sr-only">{pharmacy.name}</span>
    </span>
  );
}
