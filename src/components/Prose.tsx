export function Prose({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_p]:mt-3 [&_p]:text-muted [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:text-muted [&_li]:mt-1">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-brand-950">{title}</h1>
      <p className="!text-sm">Last updated: {updated}</p>
      {children}
    </article>
  );
}
