/**
 * Client for the Google Apps Script integration layer (apps-script/Code.gs).
 *
 * - No credentials live here: the web app runs as the pharmacy's Google account
 *   and is the only thing that can touch Sheets/Calendar.
 * - Requests use Content-Type text/plain so the browser sends a "simple"
 *   CORS request (Apps Script web apps don't answer preflight OPTIONS).
 * - When NEXT_PUBLIC_API_URL is unset the site runs in MOCK mode (in-memory,
 *   resets on reload) so the UI can be developed/tested with dummy data only.
 */
import { mockApi } from "./mock-api";

export interface Slot {
  time: string; // "HH:mm" Toronto
  available: boolean;
}

export interface BookingConfig {
  advanceDays: number;
  timeZone: string;
}

export interface AnswerRow {
  questionId: string;
  question: string;
  answer: string;
}

export interface Patient {
  firstName: string;
  lastName: string;
  dob: string;
  phone: string;
  email: string;
  healthCard?: string;
}

export interface SubmitPayload {
  idempotencyKey: string;
  serviceId: string;
  subServiceId?: string;
  questionnaireVersion: string;
  answers: AnswerRow[];
  patient: Patient;
  consent: { accepted: boolean; text: string };
  appointment?: { date: string; time: string };
  /** honeypot – must stay empty */
  website?: string;
}

export type SubmitResult =
  | { ok: true; submissionId: string; bookingId?: string; appointment?: { date: string; time: string; endTime: string } }
  | { ok: false; code: "SLOT_UNAVAILABLE" | "VALIDATION" | "DUPLICATE" | "SERVER" | "NETWORK"; message: string };

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";
export const isMockMode = !API_URL;

async function get<T>(params: Record<string, string>): Promise<T> {
  const url = `${API_URL}?${new URLSearchParams(params).toString()}`;
  const res = await fetch(url, { method: "GET", cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchConfig(): Promise<BookingConfig> {
  if (isMockMode) return mockApi.config();
  const r = await get<{ ok: boolean } & BookingConfig>({ action: "config" });
  return r;
}

export async function fetchAvailability(serviceId: string, date: string): Promise<Slot[]> {
  if (isMockMode) return mockApi.availability(serviceId, date);
  const r = await get<{ ok: boolean; slots: Slot[]; message?: string }>({ action: "availability", serviceId, date });
  if (!r.ok) throw new Error(r.message || "Could not load availability");
  return r.slots;
}

export async function submit(payload: SubmitPayload): Promise<SubmitResult> {
  if (isMockMode) return mockApi.submit(payload);
  // Retry once on network failure; the idempotency key makes retries safe.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45000);
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "submit", ...payload }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      return (await res.json()) as SubmitResult;
    } catch {
      if (attempt === 1) {
        return {
          ok: false,
          code: "NETWORK",
          message:
            "We couldn't reach the server. Please check your connection and try again — your answers have been kept.",
        };
      }
    }
  }
  return { ok: false, code: "NETWORK", message: "Network error" };
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
