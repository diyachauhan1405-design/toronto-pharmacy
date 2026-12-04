import Link from "next/link";
import { ArrowUpRight, CalendarCheck, Send } from "lucide-react";
import type { Service } from "@/config/services";
import { ServiceIcon } from "./ServiceIcon";

export function ServiceCard({ service }: { service: Service }) {
  return (
    <Link
      href={`/services/${service.slug}/`}
      className="group relative flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-card transition duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift"
    >
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-700 group-hover:text-white">
        <ServiceIcon name={service.icon} />
      </span>
      <h3 className="mt-5 text-lg font-semibold text-ink">{service.name}</h3>
      <p className="mt-2 flex-1 text-[0.95rem] text-muted">{service.summary}</p>
      <div className="mt-5 flex items-center justify-between text-sm font-semibold text-brand-700">
        <span className="inline-flex items-center gap-1.5">
          {service.appointmentRequired ? <CalendarCheck className="size-4" /> : <Send className="size-4" />}
          {service.appointmentRequired ? "Book online" : "Request online"}
        </span>
        <ArrowUpRight className="size-5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
    </Link>
  );
}
