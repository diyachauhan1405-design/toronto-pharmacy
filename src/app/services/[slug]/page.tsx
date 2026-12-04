import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Info } from "lucide-react";
import { categories, getService, services } from "@/config/services";
import { pharmacy } from "@/config/pharmacy";
import { ServiceIcon } from "@/components/ServiceIcon";

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const s = getService(slug);
  if (!s) return {};
  return {
    title: s.name,
    description: s.summary,
    alternates: { canonical: `/services/${s.slug}/` },
    openGraph: { title: `${s.name} | ${pharmacy.name}`, description: s.summary },
  };
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = getService(slug);
  if (!s) notFound();
  const category = categories.find((c) => c.id === s.category);

  return (
    <div className="grain">
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <Link href="/services/" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
          <ArrowLeft className="size-4" /> All services
        </Link>
        <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
          <span className="inline-flex size-16 shrink-0 items-center justify-center rounded-3xl bg-brand-700 text-white shadow-lg">
            <ServiceIcon name={s.icon} className="size-8" />
          </span>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-500">{category?.name}</p>
            <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-brand-950 sm:text-5xl">{s.name}</h1>
            <p className="mt-4 max-w-2xl text-lg text-muted">{s.description}</p>
          </div>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            {s.subServices && (
              <section className="rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-card">
                <h2 className="text-lg font-semibold">Conditions we can assess</h2>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {s.subServices.map((sub) => (
                    <li key={sub.id}>
                      <Link
                        href={`/book/?service=${s.slug}&condition=${sub.id}`}
                        className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-[0.95rem] font-medium transition hover:border-brand-300 hover:bg-brand-50"
                      >
                        {sub.name} <ArrowRight className="size-4 text-brand-500" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {s.eligibility && (
              <section className="rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-card">
                <h2 className="text-lg font-semibold">Eligibility</h2>
                <ul className="mt-3 space-y-2">
                  {s.eligibility.map((e) => (
                    <li key={e} className="flex gap-3"><CheckCircle2 className="mt-1 size-5 shrink-0 text-brand-600" />{e}</li>
                  ))}
                </ul>
              </section>
            )}
            {s.instructions && (
              <section className="rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-card">
                <h2 className="text-lg font-semibold">Good to know</h2>
                <ul className="mt-3 space-y-2">
                  {s.instructions.map((e) => (
                    <li key={e} className="flex gap-3"><Info className="mt-1 size-5 shrink-0 text-accent-500" />{e}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="h-fit rounded-[var(--radius-card)] bg-brand-900 p-6 text-white shadow-lift lg:sticky lg:top-24">
            <p className="text-sm text-brand-200">{s.appointmentRequired ? "Appointment" : "Online request"}</p>
            {s.durationMinutes && (
              <p className="mt-1 flex items-center gap-2 text-lg font-semibold"><Clock className="size-5" /> About {s.durationMinutes} minutes</p>
            )}
            <p className="mt-3 text-sm text-brand-100">
              {s.questionnaire ? "You'll answer a few short questions" : "Enter your details"}
              {s.appointmentRequired ? ", then choose a time." : " and we'll take it from there."}
            </p>
            <Link
              href={`/book/?service=${s.slug}`}
              className="mt-6 flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 font-semibold text-brand-900 transition hover:-translate-y-0.5"
            >
              {s.appointmentRequired ? "Book now" : "Start request"} <ArrowRight className="size-5" />
            </Link>
            <a href={pharmacy.phoneHref} className="mt-3 block text-center text-sm text-brand-200 hover:text-white">
              Prefer to call? {pharmacy.phone}
            </a>
          </aside>
        </div>
      </div>
    </div>
  );
}
