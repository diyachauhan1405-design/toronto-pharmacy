"use client";
import type { Question } from "@/config/services";

type Value = string | string[] | undefined;

export function QuestionField({
  q,
  value,
  error,
  onChange,
}: {
  q: Question;
  value: Value;
  error?: string;
  onChange: (v: Value) => void;
}) {
  const id = `q-${q.id}`;
  const describedBy = [q.help ? `${id}-help` : null, error ? `${id}-err` : null].filter(Boolean).join(" ") || undefined;
  const label = (
    <>
      {q.label}
      {q.required ? (
        <span className="ml-1 text-red-600" aria-hidden>*</span>
      ) : (
        <span className="ml-2 text-sm font-normal text-muted">(optional)</span>
      )}
    </>
  );
  const inputCls = `w-full rounded-xl border bg-white px-4 py-3 text-base outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100 ${
    error ? "border-red-400" : "border-line"
  }`;

  const choice = (options: string[], multi: boolean) => (
    <fieldset aria-describedby={describedBy} aria-invalid={!!error}>
      <legend className="mb-3 text-[1.05rem] font-semibold text-ink">{label}</legend>
      <div className={`grid gap-2.5 ${options.length <= 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {options.map((opt) => {
          const checked = multi ? Array.isArray(value) && value.includes(opt) : value === opt;
          return (
            <label
              key={opt}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${
                checked ? "border-brand-600 bg-brand-50 ring-2 ring-brand-100" : "border-line bg-white hover:border-brand-300"
              }`}
            >
              <input
                type={multi ? "checkbox" : "radio"}
                name={id}
                value={opt}
                checked={checked}
                onChange={() => {
                  if (!multi) return onChange(opt);
                  const cur = Array.isArray(value) ? value : [];
                  onChange(cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt]);
                }}
                className="size-5 accent-brand-700"
              />
              <span className="font-medium">{opt}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );

  let control: React.ReactNode;
  switch (q.type) {
    case "yesno":
      control = choice(["Yes", "No"], false);
      break;
    case "single":
      control = choice(q.options ?? [], false);
      break;
    case "multi":
      control = choice(q.options ?? [], true);
      break;
    default:
      control = (
        <>
          <label htmlFor={id} className="mb-2 block text-[1.05rem] font-semibold text-ink">{label}</label>
          {q.type === "textarea" ? (
            <textarea
              id={id}
              rows={3}
              className={inputCls}
              value={(value as string) ?? ""}
              placeholder={q.placeholder}
              aria-describedby={describedBy}
              aria-invalid={!!error}
              maxLength={2000}
              onChange={(e) => onChange(e.target.value)}
            />
          ) : q.type === "select" ? (
            <select
              id={id}
              className={inputCls}
              value={(value as string) ?? ""}
              aria-describedby={describedBy}
              aria-invalid={!!error}
              onChange={(e) => onChange(e.target.value)}
            >
              <option value="">Select…</option>
              {q.options?.map((o) => <option key={o}>{o}</option>)}
            </select>
          ) : (
            <input
              id={id}
              type={q.type === "date" ? "date" : "text"}
              className={inputCls}
              value={(value as string) ?? ""}
              placeholder={q.placeholder}
              aria-describedby={describedBy}
              aria-invalid={!!error}
              maxLength={500}
              onChange={(e) => onChange(e.target.value)}
            />
          )}
        </>
      );
  }

  return (
    <div className="step-in">
      {control}
      {q.help && <p id={`${id}-help`} className="mt-2 text-sm text-muted">{q.help}</p>}
      {error && <p id={`${id}-err`} role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
