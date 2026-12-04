"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, Phone, X, ChevronDown } from "lucide-react";
import { Logo } from "./Logo";
import { pharmacy } from "@/config/pharmacy";
import { categories, services } from "@/config/services";
import { ServiceIcon } from "./ServiceIcon";

const nav = [
  { href: "/", label: "Home" },
  { href: "/services/", label: "Services" },
  { href: "/contact/", label: "Contact" },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
    // The desktop mega-menu opens on :focus-within, so drop focus after navigating from it.
    const el = document.activeElement as HTMLElement | null;
    if (el && el.closest("header")) el.blur();
  }, [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled ? "bg-white/85 backdrop-blur-xl shadow-[0_1px_0_var(--color-line)]" : "bg-white"
      }`}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label={`${pharmacy.name} home`} className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden lg:flex items-center gap-1">
          {nav.map((item) =>
            item.label === "Services" ? (
              <div key={item.href} className="group relative">
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1 rounded-full px-4 py-2 text-[0.95rem] font-medium text-ink hover:bg-brand-50"
                >
                  Services <ChevronDown className="size-4 transition-transform group-hover:rotate-180 group-focus-within:rotate-180" />
                </Link>
                <div className="invisible absolute left-1/2 top-full w-[640px] -translate-x-1/2 pt-3 opacity-0 transition-all duration-200 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                  <div className="grid grid-cols-3 gap-6 rounded-2xl border border-line bg-white p-6 shadow-lift">
                    {categories.map((c) => (
                      <div key={c.id}>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-brand-500">{c.name}</p>
                        <ul className="space-y-1">
                          {services
                            .filter((s) => s.category === c.id)
                            .map((s) => (
                              <li key={s.id}>
                                <Link
                                  href={`/services/${s.slug}/`}
                                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink hover:bg-brand-50"
                                >
                                  <ServiceIcon name={s.icon} className="size-4 text-brand-600" />
                                  {s.name}
                                </Link>
                              </li>
                            ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                className="rounded-full px-4 py-2 text-[0.95rem] font-medium text-ink hover:bg-brand-50 aria-[current=page]:text-brand-700"
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={pharmacy.phoneHref}
            className="hidden sm:inline-flex items-center gap-2 rounded-full px-3 py-2 text-[0.95rem] font-semibold text-brand-800 hover:bg-brand-50"
          >
            <Phone className="size-4" aria-hidden /> {pharmacy.phone}
          </a>
          <Link
            href="/book/"
            className="hidden sm:inline-flex items-center rounded-full bg-brand-700 px-5 py-2.5 text-[0.95rem] font-semibold text-white shadow-sm transition hover:bg-brand-800 hover:-translate-y-px"
          >
            Book appointment
          </Link>
          <button
            type="button"
            className="lg:hidden inline-flex size-11 items-center justify-center rounded-full hover:bg-brand-50"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-nav" className="lg:hidden fixed inset-x-0 top-18 bottom-0 overflow-y-auto bg-white px-4 pb-10 pt-2 step-in">
          <nav aria-label="Mobile" className="flex flex-col">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="border-b border-line py-4 text-lg font-medium">
                {item.label}
              </Link>
            ))}
          </nav>
          <p className="mt-6 mb-2 text-xs font-semibold uppercase tracking-wider text-brand-500">Quick access</p>
          <div className="grid grid-cols-2 gap-2">
            {services.map((s) => (
              <Link
                key={s.id}
                href={`/services/${s.slug}/`}
                className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm font-medium"
              >
                <ServiceIcon name={s.icon} className="size-5 text-brand-600" /> {s.name}
              </Link>
            ))}
          </div>
          <div className="mt-6 grid gap-3">
            <Link href="/book/" className="rounded-full bg-brand-700 py-3.5 text-center font-semibold text-white">
              Book appointment
            </Link>
            <a href={pharmacy.phoneHref} className="rounded-full border border-brand-200 py-3.5 text-center font-semibold text-brand-800">
              Call {pharmacy.phone}
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
