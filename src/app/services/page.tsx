import type { Metadata } from "next";
import { categories, services } from "@/config/services";
import { ServiceCard } from "@/components/ServiceCard";
import { Reveal } from "@/components/Reveal";

export const metadata: Metadata = {
  title: "Pharmacy Services",
  description: "Prescription refills and transfers, flu shots, COVID-19 vaccines, minor ailment assessments and pharmacist consultations in Toronto.",
  alternates: { canonical: "/services/" },
};

export default function ServicesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-500">Services</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-brand-950 sm:text-5xl">How can we help?</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">Choose a service to see details, eligibility and to get started online.</p>
      {categories.map((c) => (
        <section key={c.id} className="mt-14" aria-labelledby={`cat-${c.id}`}>
          <h2 id={`cat-${c.id}`} className="text-2xl font-semibold">{c.name}</h2>
          <p className="text-muted">{c.blurb}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.filter((s) => s.category === c.id).map((s, i) => (
              <Reveal key={s.id} delay={i * 60}><ServiceCard service={s} /></Reveal>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
