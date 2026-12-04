import type { Metadata } from "next";
import { Clock, Mail, MapPin, Navigation, Phone } from "lucide-react";
import { formatHour, fullAddress, pharmacy } from "@/config/pharmacy";

export const metadata: Metadata = {
  title: "Contact & Directions",
  description: `Find ${pharmacy.name} in Toronto — address, phone number, hours and directions.`,
  alternates: { canonical: "/contact/" },
};

export default function ContactPage() {
  const q = encodeURIComponent(pharmacy.mapsQuery);
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-brand-950 sm:text-5xl">Contact us</h1>
      <p className="mt-3 max-w-xl text-lg text-muted">Questions about a prescription or service? Call or visit us — we're happy to help.</p>
      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4">
          <Card icon={<MapPin />} title="Address">
            <p>{fullAddress()}</p>
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 font-semibold text-brand-700 hover:underline">
              <Navigation className="size-4" /> Get directions
            </a>
          </Card>
          <Card icon={<Phone />} title="Phone">
            <a href={pharmacy.phoneHref} className="text-lg font-semibold text-brand-800">{pharmacy.phone}</a>
          </Card>
          {pharmacy.email && (
            <Card icon={<Mail />} title="Email">
              <a href={`mailto:${pharmacy.email}`} className="font-semibold text-brand-800">{pharmacy.email}</a>
            </Card>
          )}
          <Card icon={<Clock />} title="Hours">
            <dl className="space-y-1">
              {pharmacy.hours.map((h) => (
                <div key={h.day} className="flex justify-between gap-6">
                  <dt className="text-muted">{h.day}</dt>
                  <dd className="font-medium">{h.open && h.close ? `${formatHour(h.open)} – ${formatHour(h.close)}` : "Closed"}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
        <div className="min-h-96 overflow-hidden rounded-[var(--radius-card)] border border-line shadow-card">
          <iframe
            title={`Map showing ${pharmacy.name}`}
            src={`https://www.google.com/maps?q=${q}&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-full min-h-96 w-full border-0"
          />
        </div>
      </div>
    </div>
  );
}

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="flex gap-4 rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-card">
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 [&>svg]:size-5">{icon}</span>
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-brand-500">{title}</h2>
        <div className="mt-1">{children}</div>
      </div>
    </section>
  );
}
