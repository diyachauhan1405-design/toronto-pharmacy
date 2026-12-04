import Link from "next/link";
import { Logo } from "./Logo";
import { formatHour, fullAddress, pharmacy } from "@/config/pharmacy";
import { services } from "@/config/services";

export function Footer() {
  return (
    <footer className="bg-brand-950 text-brand-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm text-brand-200">{pharmacy.tagline}</p>
          <p className="mt-4 text-sm">
            {fullAddress()}
            <br />
            <a href={pharmacy.phoneHref} className="font-semibold text-white hover:underline">{pharmacy.phone}</a>
            {pharmacy.email && (
              <>
                <br />
                <a href={`mailto:${pharmacy.email}`} className="hover:underline">{pharmacy.email}</a>
              </>
            )}
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Services</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {services.map((s) => (
              <li key={s.id}><Link href={`/services/${s.slug}/`} className="hover:text-white hover:underline">{s.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Hours</h2>
          <dl className="mt-4 space-y-1.5 text-sm">
            {pharmacy.hours.map((h) => (
              <div key={h.day} className="flex justify-between gap-4 max-w-56">
                <dt>{h.day}</dt>
                <dd className="text-white">{h.open && h.close ? `${formatHour(h.open)} – ${formatHour(h.close)}` : "Closed"}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Pharmacy</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link href="/" className="hover:text-white hover:underline">Home</Link></li>
            <li><Link href="/services/" className="hover:text-white hover:underline">All services</Link></li>
            <li><Link href="/book/" className="hover:text-white hover:underline">Book an appointment</Link></li>
            <li><Link href="/contact/" className="hover:text-white hover:underline">Contact & directions</Link></li>
            <li><Link href="/privacy/" className="hover:text-white hover:underline">Privacy policy</Link></li>
            <li><Link href="/terms/" className="hover:text-white hover:underline">Terms of use</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-6 text-xs text-brand-300 sm:px-6 lg:px-8">
          © {new Date().getFullYear()} {pharmacy.name}. All rights reserved. In an emergency, call 911.
        </p>
      </div>
    </footer>
  );
}
