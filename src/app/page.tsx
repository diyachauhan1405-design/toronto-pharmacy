import Link from "next/link";
import { ArrowRight, CalendarCheck, Clock, MapPin, Phone, ShieldCheck, Sparkles } from "lucide-react";
import { categories, services } from "@/config/services";
import { formatHour, fullAddress, pharmacy } from "@/config/pharmacy";
import { ServiceCard } from "@/components/ServiceCard";
import { ServiceIcon } from "@/components/ServiceIcon";
import { Reveal } from "@/components/Reveal";

export default function HomePage() {
  const featured = services.filter((s) => s.appointmentRequired);
  const rx = services.filter((s) => s.category === "prescriptions");

  return (
    <>
      {/* Hero */}
      <section className="grain relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:pb-28 lg:pt-20">
          <div className="step-in">
            <p className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/70 px-3.5 py-1.5 text-sm font-medium text-brand-700">
              <Sparkles className="size-4" /> Now booking online — Toronto, ON
            </p>
            <h1 className="mt-6 font-display text-[2.6rem] font-semibold leading-[1.05] tracking-tight text-brand-950 sm:text-6xl lg:text-[4.25rem]">
              Pharmacy care that <em className="text-brand-600">fits your day.</em>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted">
              Book vaccines and pharmacist assessments, refill or transfer prescriptions, and get expert advice — all
              from your phone, in a couple of minutes.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/book/"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-700 px-7 py-4 font-semibold text-white shadow-lg shadow-brand-900/15 transition hover:-translate-y-0.5 hover:bg-brand-800"
              >
                <CalendarCheck className="size-5" /> Book an appointment
              </Link>
              <Link
                href="/services/prescription-refill/"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-brand-200 bg-white px-7 py-4 font-semibold text-brand-800 transition hover:border-brand-400"
              >
                Refill a prescription <ArrowRight className="size-5" />
              </Link>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-brand-100 pt-6 text-sm">
              <div><dt className="text-muted">Same-week</dt><dd className="font-semibold text-ink">appointments</dd></div>
              <div><dt className="text-muted">Free</dt><dd className="font-semibold text-ink">minor ailment care*</dd></div>
              <div><dt className="text-muted">Private</dt><dd className="font-semibold text-ink">consultations</dd></div>
            </dl>
          </div>

          <div className="relative step-in" style={{ animationDelay: "120ms" }}>
            <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-brand-100 to-transparent blur-2xl" />
            <div className="rounded-[2rem] border border-white bg-white/80 p-6 shadow-lift backdrop-blur sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-500">What do you need today?</p>
              <ul className="mt-5 grid gap-3">
                {services.slice(0, 6).map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/book/?service=${s.slug}`}
                      className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-3.5 transition hover:border-brand-300 hover:shadow-card"
                    >
                      <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 group-hover:bg-brand-700 group-hover:text-white transition">
                        <ServiceIcon name={s.icon} className="size-5" />
                      </span>
                      <span className="flex-1">
                        <span className="block font-semibold text-ink">{s.name}</span>
                        <span className="block text-sm text-muted">{s.appointmentRequired ? `Book · ${s.durationMinutes} min` : "Online request"}</span>
                      </span>
                      <ArrowRight className="size-5 text-brand-400 transition group-hover:translate-x-1 group-hover:text-brand-700" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Intro */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal className="grid gap-10 lg:grid-cols-2 lg:gap-20">
          <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight text-brand-950 sm:text-5xl">
            A neighbourhood pharmacy with time for you.
          </h2>
          <div className="space-y-4 text-lg text-muted">
            <p>
              At {pharmacy.name}, our pharmacists do more than fill prescriptions. We assess and treat common conditions,
              give vaccines, and take the time to answer your questions.
            </p>
            <p className="flex items-start gap-3 text-base">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-600" />
              Your information is handled privately and securely in line with Ontario's PHIPA.
            </p>
          </div>
        </Reveal>
      </section>

      {/* Services by category */}
      <section className="bg-surface py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-500">Our services</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-brand-950 sm:text-4xl">Everything you need, in one place</h2>
            </div>
            <Link href="/services/" className="inline-flex items-center gap-2 font-semibold text-brand-700 hover:underline">
              View all services <ArrowRight className="size-4" />
            </Link>
          </Reveal>
          {categories.map((c) => (
            <div key={c.id} className="mt-12">
              <Reveal>
                <h3 className="text-xl font-semibold text-ink">{c.name}</h3>
                <p className="text-muted">{c.blurb}</p>
              </Reveal>
              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {services
                  .filter((s) => s.category === c.id)
                  .map((s, i) => (
                    <Reveal key={s.id} delay={i * 70}>
                      <ServiceCard service={s} />
                    </Reveal>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Prescription strip */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal className="overflow-hidden rounded-[2rem] bg-brand-800 p-8 text-white sm:p-12 lg:flex lg:items-center lg:justify-between lg:gap-12">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Prescriptions, without the line-up.</h2>
            <p className="mt-3 text-brand-100">Send us your request online and we'll let you know when it's ready.</p>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-3 lg:mt-0 lg:shrink-0">
            {rx.map((s) => (
              <Link
                key={s.id}
                href={`/book/?service=${s.slug}`}
                className="flex items-center gap-3 rounded-2xl bg-white/10 px-5 py-4 font-semibold backdrop-blur transition hover:bg-white hover:text-brand-800"
              >
                <ServiceIcon name={s.icon} className="size-5" /> {s.name}
              </Link>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Book CTA + hours + location */}
      <section className="bg-surface py-20">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-3 lg:px-8">
          <Reveal className="rounded-[var(--radius-card)] bg-white p-8 shadow-card">
            <CalendarCheck className="size-8 text-brand-600" />
            <h2 className="mt-4 text-xl font-semibold">Book an appointment</h2>
            <p className="mt-2 text-muted">Pick a service and a time that works for you.</p>
            <ul className="mt-4 space-y-1 text-sm">
              {featured.map((s) => (
                <li key={s.id}>
                  <Link href={`/book/?service=${s.slug}`} className="font-medium text-brand-700 hover:underline">{s.name} →</Link>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={80} className="rounded-[var(--radius-card)] bg-white p-8 shadow-card">
            <Clock className="size-8 text-brand-600" />
            <h2 className="mt-4 text-xl font-semibold">Hours</h2>
            <dl className="mt-4 space-y-1.5 text-[0.95rem]">
              {pharmacy.hours.map((h) => (
                <div key={h.day} className="flex justify-between">
                  <dt className="text-muted">{h.day}</dt>
                  <dd className="font-medium">{h.open && h.close ? `${formatHour(h.open)} – ${formatHour(h.close)}` : "Closed"}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
          <Reveal delay={160} className="rounded-[var(--radius-card)] bg-white p-8 shadow-card">
            <MapPin className="size-8 text-brand-600" />
            <h2 className="mt-4 text-xl font-semibold">Visit us</h2>
            <p className="mt-2 text-muted">{fullAddress()}</p>
            <a href={pharmacy.phoneHref} className="mt-4 inline-flex items-center gap-2 font-semibold text-brand-700">
              <Phone className="size-4" /> {pharmacy.phone}
            </a>
            <div className="mt-4">
              <Link href="/contact/" className="inline-flex items-center gap-2 rounded-full border border-brand-200 px-5 py-2.5 font-semibold text-brand-800 hover:border-brand-400">
                Get directions <ArrowRight className="size-4" />
              </Link>
            </div>
          </Reveal>
        </div>
        <p className="mx-auto mt-8 max-w-7xl px-4 text-xs text-muted sm:px-6 lg:px-8">
          *Minor ailment assessments are publicly funded for Ontario residents with a valid health card.
        </p>
      </section>
    </>
  );
}
