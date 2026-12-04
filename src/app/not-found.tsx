import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-28 text-center">
      <p className="font-display text-7xl font-semibold text-brand-200">404</p>
      <h1 className="mt-4 text-2xl font-semibold">We couldn't find that page</h1>
      <p className="mt-2 text-muted">It may have moved. Try one of these instead:</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="rounded-full bg-brand-700 px-6 py-3 font-semibold text-white">Home</Link>
        <Link href="/services/" className="rounded-full border border-brand-200 px-6 py-3 font-semibold text-brand-800">Services</Link>
        <Link href="/book/" className="rounded-full border border-brand-200 px-6 py-3 font-semibold text-brand-800">Book</Link>
      </div>
    </div>
  );
}
