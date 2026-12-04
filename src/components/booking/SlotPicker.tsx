"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, RefreshCw } from "lucide-react";
import { fetchAvailability, type Slot } from "@/lib/api";
import { addDays, formatDateLong, formatDateParts, formatTime, torontoToday } from "@/lib/time";

export function SlotPicker({
  serviceId,
  advanceDays,
  value,
  onChange,
  refreshToken,
}: {
  serviceId: string;
  advanceDays: number;
  value?: { date: string; time: string };
  onChange: (v: { date: string; time: string } | undefined) => void;
  /** bump to force a refresh (e.g. after a booking conflict) */
  refreshToken: number;
}) {
  const today = torontoToday();
  const days = useMemo(() => Array.from({ length: advanceDays + 1 }, (_, i) => addDays(today, i)), [today, advanceDays]);
  const [date, setDate] = useState(value?.date ?? today);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const reqId = useRef(0);

  const load = useCallback(
    async (d: string) => {
      const id = ++reqId.current;
      setLoading(true);
      setError(null);
      try {
        const s = await fetchAvailability(serviceId, d);
        if (id !== reqId.current) return;
        setSlots(s);
        // Drop a previously chosen time that is no longer free.
        if (value && value.date === d && !s.find((x) => x.time === value.time && x.available)) onChange(undefined);
      } catch {
        if (id === reqId.current) setError("We couldn't load available times. Please try again.");
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [serviceId],
  );

  useEffect(() => {
    load(date);
  }, [date, load, refreshToken]);

  const scroll = (dir: number) => stripRef.current?.scrollBy({ left: dir * 280, behavior: "smooth" });
  const available = slots?.filter((s) => s.available) ?? [];

  return (
    <div>
      <div className="flex items-center justify-between">
        <h3 className="text-[1.05rem] font-semibold">Choose a date</h3>
        <div className="hidden gap-1 sm:flex">
          <button type="button" onClick={() => scroll(-1)} className="inline-flex size-9 items-center justify-center rounded-full border border-line hover:bg-brand-50" aria-label="Earlier dates"><ChevronLeft className="size-4" /></button>
          <button type="button" onClick={() => scroll(1)} className="inline-flex size-9 items-center justify-center rounded-full border border-line hover:bg-brand-50" aria-label="Later dates"><ChevronRight className="size-4" /></button>
        </div>
      </div>
      <div ref={stripRef} role="listbox" aria-label="Appointment date" className="-mx-1 mt-3 flex snap-x gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
        {days.map((d) => {
          const p = formatDateParts(d);
          const selected = d === date;
          return (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={selected}
              aria-label={formatDateLong(d)}
              onClick={() => setDate(d)}
              className={`flex w-[4.5rem] shrink-0 snap-start flex-col items-center rounded-2xl border px-2 py-3 transition ${
                selected ? "border-brand-700 bg-brand-700 text-white shadow-md" : "border-line bg-white hover:border-brand-300"
              }`}
            >
              <span className={`text-xs font-medium uppercase ${selected ? "text-brand-100" : "text-muted"}`}>{p.weekday}</span>
              <span className="text-xl font-semibold">{p.day}</span>
              <span className={`text-xs ${selected ? "text-brand-100" : "text-muted"}`}>{p.month}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <h3 className="text-[1.05rem] font-semibold">
          Available times <span className="font-normal text-muted">· {formatDateLong(date)}</span>
        </h3>
        <button type="button" onClick={() => load(date)} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">All times are Toronto time (ET).</p>

      <div className="mt-4 min-h-32" aria-live="polite" aria-busy={loading}>
        {loading && !slots ? (
          <div className="flex items-center gap-2 text-muted"><Loader2 className="size-5 animate-spin" /> Checking availability…</div>
        ) : error ? (
          <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>
        ) : slots && available.length === 0 ? (
          <p className="rounded-xl bg-surface p-4 text-muted">No appointments available on this day. Please choose another date.</p>
        ) : (
          <div className={`grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 transition-opacity ${loading ? "opacity-50" : ""}`}>
            {slots?.map((s) => {
              const selected = value?.date === date && value.time === s.time;
              return (
                <button
                  key={s.time}
                  type="button"
                  disabled={!s.available}
                  aria-pressed={selected}
                  onClick={() => onChange({ date, time: s.time })}
                  className={`min-h-12 rounded-xl border px-2 py-2.5 text-[0.95rem] font-semibold transition ${
                    selected
                      ? "pop border-brand-700 bg-brand-700 text-white shadow-md"
                      : s.available
                        ? "border-line bg-white text-ink hover:-translate-y-px hover:border-brand-400"
                        : "cursor-not-allowed border-transparent bg-surface text-muted/60 line-through"
                  }`}
                >
                  {formatTime(s.time)}
                  <span className="sr-only">{s.available ? "" : " (unavailable)"}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
