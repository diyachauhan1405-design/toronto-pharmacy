import type { Metadata } from "next";
import { Suspense } from "react";
import { BookClient } from "./BookClient";

export const metadata: Metadata = {
  title: "Book an Appointment",
  description: "Book a flu shot, COVID-19 vaccine, minor ailment assessment or pharmacist consultation, or send a prescription request online.",
  alternates: { canonical: "/book/" },
  // Booking pages carry no patient data in the URL, but there's nothing to index beyond the entry point.
  robots: { index: true, follow: true },
};

export default function BookPage() {
  return (
    <div className="grain min-h-[70vh]">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-brand-950">Book or request a service</h1>
        <p className="mt-2 text-muted">It only takes a couple of minutes.</p>
        <div className="mt-8 rounded-[1.75rem] border border-line bg-white p-5 shadow-lift sm:p-8">
          <Suspense fallback={<p className="text-muted">Loading…</p>}>
            <BookClient />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
