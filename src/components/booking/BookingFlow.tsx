"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Loader2, MapPin, Pencil, Phone } from "lucide-react";
import { getService, isVisible, services, visibleQuestions, type Service } from "@/config/services";
import { fullAddress, pharmacy } from "@/config/pharmacy";
import { fetchConfig, isMockMode, newIdempotencyKey, submit, type Patient, type SubmitResult } from "@/lib/api";
import { formatDateLong, formatTime, torontoToday } from "@/lib/time";
import { ServiceIcon } from "@/components/ServiceIcon";
import { QuestionField } from "./QuestionField";
import { SlotPicker } from "./SlotPicker";

type Answers = Record<string, string | string[] | undefined>;
type StepId = "service" | "questions" | "details" | "slot" | "review" | "done";

const CONSENT_TEXT =
  "I confirm the information provided is accurate and I consent to Renew Toronto Pharmacy collecting, using and storing my personal health information to provide the requested service, as described in the Privacy Policy.";

const emptyPatient: Patient = { firstName: "", lastName: "", dob: "", phone: "", email: "", healthCard: "" };

export function BookingFlow({ initialService, initialCondition }: { initialService?: string; initialCondition?: string }) {
  const [service, setService] = useState<Service | undefined>(() => (initialService ? getService(initialService) : undefined));
  const [condition, setCondition] = useState<string | undefined>(initialCondition);
  const [answers, setAnswers] = useState<Answers>({});
  const [patient, setPatient] = useState<Patient>(emptyPatient);
  const [slot, setSlot] = useState<{ date: string; time: string } | undefined>();
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState<StepId>(service ? "questions" : "service");
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [result, setResult] = useState<Extract<SubmitResult, { ok: true }> | null>(null);
  const [advanceDays, setAdvanceDays] = useState(30);
  const [refreshToken, setRefreshToken] = useState(0);
  // One idempotency key per attempt-set; regenerated only when the user changes the slot after a conflict.
  const idemKey = useRef(newIdempotencyKey());
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Arriving from a scrolled page, the Suspense fallback leaves the window scrolled down.
    window.scrollTo(0, 0);
    fetchConfig().then((c) => setAdvanceDays(c.advanceDays)).catch(() => {});
  }, []);

  const steps: StepId[] = useMemo(() => {
    const s: StepId[] = ["service"];
    if (service?.questionnaire || service?.subServices) s.push("questions");
    s.push("details");
    if (service?.appointmentRequired) s.push("slot");
    s.push("review");
    return s;
  }, [service]);

  const stepLabels: Record<StepId, string> = {
    service: "Service",
    questions: "Questions",
    details: "Your details",
    slot: "Date & time",
    review: "Review",
    done: "Done",
  };

  const go = (s: StepId) => {
    setErrors({});
    setBanner(null);
    setStep(s);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const next = () => go(steps[steps.indexOf(step) + 1]);
  const back = () => go(steps[Math.max(0, steps.indexOf(step) - 1)]);

  // ---- conditional logic: drop answers to questions that are no longer visible
  const setAnswer = (id: string, v: Answers[string]) => {
    setAnswers((prev) => {
      const nextA: Answers = { ...prev, [id]: v };
      for (const q of service?.questionnaire?.questions ?? []) {
        if (!isVisible(q, nextA)) delete nextA[q.id];
      }
      return nextA;
    });
    setErrors((e) => ({ ...e, [id]: "" }));
  };

  const visible = visibleQuestions(service?.questionnaire, answers);
  const stopHit = visible.find((q) => q.stopIf && answers[q.id] != null && q.stopIf.anyOf.includes(String(answers[q.id])));

  // ---- validation
  function validateQuestions(): boolean {
    const e: Record<string, string> = {};
    if (service?.subServices && !condition) e.__condition = "Please choose the condition you'd like assessed.";
    for (const q of visible) {
      const v = answers[q.id];
      const empty = v == null || (Array.isArray(v) ? v.length === 0 : String(v).trim() === "");
      if (q.required && empty) e[q.id] = "This question is required.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function validateDetails(): boolean {
    const e: Record<string, string> = {};
    if (!patient.firstName.trim()) e.firstName = "Please enter your first name.";
    if (!patient.lastName.trim()) e.lastName = "Please enter your last name.";
    if (!patient.dob) e.dob = "Please enter your date of birth.";
    else if (patient.dob > torontoToday() || patient.dob < "1900-01-01") e.dob = "Please enter a valid date of birth.";
    const digits = patient.phone.replace(/\D/g, "");
    if (!(digits.length === 10 || (digits.length === 11 && digits.startsWith("1")))) e.phone = "Please enter a valid 10-digit phone number.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(patient.email.trim())) e.email = "Please enter a valid email address.";
    if (patient.healthCard && !/^\d{10}\s?[A-Za-z]{0,2}$/.test(patient.healthCard.replace(/[-\s]/g, "").trim()))
      e.healthCard = "Ontario health card numbers have 10 digits, optionally followed by a 2-letter version code.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function onContinue() {
    if (step === "questions" && !validateQuestions()) return;
    if (step === "details" && !validateDetails()) return;
    if (step === "slot" && !slot) {
      setErrors({ __slot: "Please choose an available time." });
      return;
    }
    next();
  }

  async function onSubmit() {
    if (!service) return;
    if (!consent) {
      setErrors({ __consent: "Please confirm your consent to continue." });
      return;
    }
    setSubmitting(true);
    setBanner(null);
    const answerRows = visible.map((q) => {
      const v = answers[q.id];
      return { questionId: q.id, question: q.label, answer: Array.isArray(v) ? v.join("; ") : (v ?? "") };
    });
    if (condition) {
      const sub = service.subServices?.find((s) => s.id === condition);
      answerRows.unshift({ questionId: "condition", question: "Condition", answer: sub?.name ?? condition });
    }
    const res = await submit({
      idempotencyKey: idemKey.current,
      serviceId: service.id,
      subServiceId: condition,
      questionnaireVersion: service.questionnaire?.version ?? "none",
      answers: answerRows,
      patient: { ...patient, phone: patient.phone.trim(), email: patient.email.trim() },
      consent: { accepted: true, text: CONSENT_TEXT },
      appointment: service.appointmentRequired ? slot : undefined,
      website: honeypot,
    });
    setSubmitting(false);
    if (res.ok) {
      setResult(res);
      go("done");
      return;
    }
    if (res.code === "SLOT_UNAVAILABLE") {
      // Keep all answers; send the patient back to pick another time (requirements §6.5).
      setSlot(undefined);
      idemKey.current = newIdempotencyKey();
      setRefreshToken((t) => t + 1);
      go("slot");
      setBanner(res.message);
      return;
    }
    setBanner(res.message || "Something went wrong. Please try again.");
  }

  // ---------------------------------------------------------------- render
  const stepIndex = steps.indexOf(step);
  const progress = step === "done" ? 100 : Math.round((stepIndex / (steps.length - 1)) * 100);

  return (
    <div ref={topRef} className="scroll-mt-24">
      {isMockMode && (
        <p className="mb-4 rounded-xl border border-accent-400/50 bg-accent-400/10 px-4 py-2 text-sm text-ink">
          <strong>Demo mode:</strong> no Google integration configured — use dummy data only. Bookings are kept in memory.
        </p>
      )}

      {step !== "done" && (
        <div className="mb-8">
          {service && (
            <div className="mb-4 flex items-center gap-3">
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <ServiceIcon name={service.icon} className="size-5" />
              </span>
              <div>
                <p className="text-sm text-muted">Selected service</p>
                <p className="font-semibold">{service.name}{condition && ` · ${service.subServices?.find((s) => s.id === condition)?.name}`}</p>
              </div>
            </div>
          )}
          <ol className="flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label="Progress">
            {steps.map((s, i) => (
              <li key={s} aria-current={s === step ? "step" : undefined} className={`flex items-center gap-1.5 ${i <= stepIndex ? "text-brand-700 font-semibold" : "text-muted"}`}>
                <span className={`inline-flex size-5 items-center justify-center rounded-full text-[0.7rem] ${i < stepIndex ? "bg-brand-700 text-white" : i === stepIndex ? "border-2 border-brand-700" : "border border-line"}`}>
                  {i < stepIndex ? <Check className="size-3" /> : i + 1}
                </span>
                {stepLabels[s]}
              </li>
            ))}
          </ol>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-brand-50" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {banner && (
        <div role="alert" className="mb-6 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 step-in">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" /> <p>{banner}</p>
        </div>
      )}

      <div key={step} className="step-in">
        {step === "service" && (
          <div>
            <h2 className="text-2xl font-semibold">Which service do you need?</h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {services.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setService(s);
                    setAnswers({});
                    setCondition(undefined);
                    setSlot(undefined);
                    setStep(s.questionnaire || s.subServices ? "questions" : "details");
                  }}
                  className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-brand-300 hover:shadow-card"
                >
                  <span className="inline-flex size-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-700 group-hover:text-white">
                    <ServiceIcon name={s.icon} />
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold">{s.name}</span>
                    <span className="block text-sm text-muted">{s.appointmentRequired ? "Book an appointment" : "Online request"}</span>
                  </span>
                  <ArrowRight className="size-5 text-brand-400" />
                </button>
              ))}
            </div>
          </div>
        )}

        {step === "questions" && service && (
          <div className="space-y-8">
            <div>
              <h2 className="text-2xl font-semibold">A few questions</h2>
              <p className="mt-1 text-muted">Fields marked <span className="text-red-600">*</span> are required.</p>
            </div>
            {service.subServices && (
              <div>
                <label htmlFor="condition" className="mb-2 block text-[1.05rem] font-semibold">
                  Which condition would you like assessed?<span className="ml-1 text-red-600" aria-hidden>*</span>
                </label>
                <select
                  id="condition"
                  value={condition ?? ""}
                  onChange={(e) => setCondition(e.target.value || undefined)}
                  aria-invalid={!!errors.__condition}
                  className={`w-full rounded-xl border bg-white px-4 py-3 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 ${errors.__condition ? "border-red-400" : "border-line"}`}
                >
                  <option value="">Select a condition…</option>
                  {service.subServices.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                {errors.__condition && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{errors.__condition}</p>}
              </div>
            )}
            {visible.map((q) => (
              <QuestionField key={q.id} q={q} value={answers[q.id]} error={errors[q.id]} onChange={(v) => setAnswer(q.id, v)} />
            ))}
            {stopHit && (
              <div role="alert" className="flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
                <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                <div>
                  <p>{stopHit.stopIf!.message}</p>
                  <a href={pharmacy.phoneHref} className="mt-2 inline-flex items-center gap-1.5 font-semibold underline"><Phone className="size-4" />{pharmacy.phone}</a>
                </div>
              </div>
            )}
          </div>
        )}

        {step === "details" && service && (
          <div>
            <h2 className="text-2xl font-semibold">Your details</h2>
            <p className="mt-1 text-muted">We use this to identify you and contact you about your {service.appointmentRequired ? "appointment" : "request"}.</p>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              {(
                [
                  ["firstName", "First name", "text", "given-name"],
                  ["lastName", "Last name", "text", "family-name"],
                  ["dob", "Date of birth", "date", "bday"],
                  ["phone", "Phone number", "tel", "tel"],
                  ["email", "Email address", "email", "email"],
                  ...(service.askHealthCard ? [["healthCard", "Ontario health card number", "text", "off"]] : []),
                ] as [keyof Patient, string, string, string][]
              ).map(([key, label, type, ac]) => (
                <div key={key} className={key === "email" ? "sm:col-span-2" : ""}>
                  <label htmlFor={`p-${key}`} className="mb-2 block font-semibold">
                    {label}
                    {key === "healthCard" ? <span className="ml-2 text-sm font-normal text-muted">(if available)</span> : <span className="ml-1 text-red-600" aria-hidden>*</span>}
                  </label>
                  <input
                    id={`p-${key}`}
                    type={type}
                    autoComplete={ac}
                    inputMode={key === "phone" ? "tel" : undefined}
                    max={key === "dob" ? torontoToday() : undefined}
                    value={patient[key] ?? ""}
                    maxLength={120}
                    aria-invalid={!!errors[key]}
                    aria-describedby={errors[key] ? `p-${key}-err` : undefined}
                    onChange={(e) => {
                      setPatient((p) => ({ ...p, [key]: e.target.value }));
                      setErrors((er) => ({ ...er, [key]: "" }));
                    }}
                    className={`w-full rounded-xl border bg-white px-4 py-3 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100 ${errors[key] ? "border-red-400" : "border-line"}`}
                  />
                  {errors[key] && <p id={`p-${key}-err`} role="alert" className="mt-2 text-sm font-medium text-red-700">{errors[key]}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {step === "slot" && service && (
          <div>
            <h2 className="mb-6 text-2xl font-semibold">Pick a date & time</h2>
            <SlotPicker serviceId={service.id} advanceDays={advanceDays} value={slot} onChange={(v) => { setSlot(v); setErrors({}); }} refreshToken={refreshToken} />
            {errors.__slot && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{errors.__slot}</p>}
          </div>
        )}

        {step === "review" && service && (
          <div>
            <h2 className="text-2xl font-semibold">Review & confirm</h2>
            <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
              <ReviewRow title="Service" onEdit={() => go("service")}>
                {service.name}
                {condition && ` — ${service.subServices?.find((s) => s.id === condition)?.name}`}
              </ReviewRow>
              {service.appointmentRequired && slot && (
                <ReviewRow title="Appointment" onEdit={() => go("slot")}>
                  {formatDateLong(slot.date)} at {formatTime(slot.time)} (Toronto time)
                </ReviewRow>
              )}
              <ReviewRow title="Your details" onEdit={() => go("details")}>
                {patient.firstName} {patient.lastName} · DOB {patient.dob}
                <br />
                {patient.phone} · {patient.email}
                {patient.healthCard && <><br />Health card on file</>}
              </ReviewRow>
              {visible.length > 0 && (
                <ReviewRow title="Your answers" onEdit={() => go("questions")}>
                  <dl className="space-y-2">
                    {visible.map((q) => {
                      const v = answers[q.id];
                      return (
                        <div key={q.id}>
                          <dt className="text-sm text-muted">{q.label}</dt>
                          <dd>{Array.isArray(v) ? v.join(", ") : v || "—"}</dd>
                        </div>
                      );
                    })}
                  </dl>
                </ReviewRow>
              )}
            </div>

            <label className={`mt-6 flex cursor-pointer gap-3 rounded-2xl border p-4 ${errors.__consent ? "border-red-400 bg-red-50" : "border-line bg-surface"}`}>
              <input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setErrors({}); }} className="mt-1 size-5 shrink-0 accent-brand-700" />
              <span className="text-[0.95rem]">
                {CONSENT_TEXT.replace("Privacy Policy.", "")}
                <Link href="/privacy/" target="_blank" className="font-semibold text-brand-700 underline">Privacy Policy</Link>.
              </span>
            </label>
            {errors.__consent && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{errors.__consent}</p>}

            {/* Honeypot: hidden from people and assistive tech, bots tend to fill it. */}
            <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>Website<input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} /></label>
            </div>
          </div>
        )}

        {step === "done" && service && result && (
          <div className="text-center">
            <div className="pop mx-auto inline-flex size-20 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg">
              <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path className="draw" d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </div>
            <h2 className="mt-6 font-display text-3xl font-semibold text-brand-950">
              {result.bookingId ? "Your appointment is confirmed" : "Your request has been received"}
            </h2>
            <p className="mt-2 text-muted">Thank you, {patient.firstName}. Please keep your reference number.</p>

            <dl className="mx-auto mt-8 max-w-md divide-y divide-line rounded-2xl border border-line bg-white text-left">
              <ConfRow k="Name" v={`${patient.firstName} ${patient.lastName}`} />
              <ConfRow k="Service" v={service.name + (condition ? ` — ${service.subServices?.find((s) => s.id === condition)?.name}` : "")} />
              {result.appointment && (
                <>
                  <ConfRow k="Date" v={formatDateLong(result.appointment.date)} />
                  <ConfRow k="Time" v={`${formatTime(result.appointment.time)} – ${formatTime(result.appointment.endTime)} (Toronto time)`} />
                </>
              )}
              <ConfRow k="Reference" v={result.bookingId ?? result.submissionId} mono />
            </dl>

            <div className="mx-auto mt-6 max-w-md rounded-2xl bg-surface p-5 text-left text-[0.95rem]">
              <p className="flex gap-2"><MapPin className="mt-0.5 size-5 shrink-0 text-brand-600" />{fullAddress()}</p>
              <p className="mt-2 flex gap-2"><Phone className="mt-0.5 size-5 shrink-0 text-brand-600" /><a href={pharmacy.phoneHref} className="font-semibold">{pharmacy.phone}</a></p>
              {service.instructions && (
                <ul className="mt-3 list-disc space-y-1 pl-6 text-muted">
                  {service.instructions.map((i) => <li key={i}>{i}</li>)}
                </ul>
              )}
              {!result.bookingId && <p className="mt-3 text-muted">Our team will contact you if we need anything else.</p>}
            </div>
            <Link href="/" className="mt-8 inline-flex items-center gap-2 rounded-full border border-brand-200 px-6 py-3 font-semibold text-brand-800 hover:border-brand-400">
              Back to home
            </Link>
          </div>
        )}
      </div>

      {step !== "service" && step !== "done" && (
        <div className="mt-10 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-between">
          <button type="button" onClick={back} disabled={submitting} className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 font-semibold text-brand-800 hover:bg-brand-50 disabled:opacity-50">
            <ArrowLeft className="size-5" /> Back
          </button>
          {step === "review" ? (
            <button type="button" onClick={onSubmit} disabled={submitting} className="inline-flex min-w-52 items-center justify-center gap-2 rounded-full bg-brand-700 px-7 py-3.5 font-semibold text-white shadow-md transition hover:bg-brand-800 disabled:opacity-70">
              {submitting ? <><Loader2 className="size-5 animate-spin" /> Submitting…</> : <>{service?.appointmentRequired ? "Confirm appointment" : "Submit request"} <Check className="size-5" /></>}
            </button>
          ) : (
            <button type="button" onClick={onContinue} disabled={!!stopHit && step === "questions"} className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-700 px-7 py-3.5 font-semibold text-white shadow-md transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50">
              Continue <ArrowRight className="size-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ReviewRow({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 p-5">
      <div className="flex-1">
        <p className="text-sm font-semibold uppercase tracking-wider text-brand-500">{title}</p>
        <div className="mt-1">{children}</div>
      </div>
      <button type="button" onClick={onEdit} className="inline-flex h-fit items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
        <Pencil className="size-3.5" /> Edit
      </button>
    </div>
  );
}

function ConfRow({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4 px-5 py-3">
      <dt className="text-muted">{k}</dt>
      <dd className={`text-right font-semibold ${mono ? "font-mono tracking-wide text-brand-800" : ""}`}>{v}</dd>
    </div>
  );
}
