/**
 * Service catalogue + questionnaires.
 *
 * This file is the single source of truth for what the website shows and asks.
 * Add/edit services and questions here without touching any component code.
 *
 * IMPORTANT (requirements §2, §4.1, §17):
 *   The reference site (renewtorontopharmacy.ca/4169003851) was returning a 404
 *   at build time, so the services below were seeded from the services the site
 *   advertises in its metadata (prescription refills, medication pickup,
 *   walk-in clinic, flu shots, COVID-19 vaccines, minor ailments).
 *   Every questionnaire is marked `verified: false` until its exact wording,
 *   order, options and conditional logic are confirmed against the reference
 *   site / approved by the pharmacy. See docs/AUDIT_CHECKLIST.md.
 *
 * Server-side, the Apps Script reads appointment duration/buffer/active status
 * from the "Services" sheet — keep `id` values identical in both places.
 */

export type QuestionType = "single" | "multi" | "yesno" | "text" | "textarea" | "date" | "select";

export interface Condition {
  /** id of an earlier question in the same questionnaire */
  questionId: string;
  /** shown when the answer equals (single/yesno/select) or includes (multi) any of these */
  anyOf: string[];
}

export interface Question {
  id: string;
  label: string;
  type: QuestionType;
  required?: boolean;
  options?: string[];
  help?: string;
  placeholder?: string;
  /** Question is only shown (and only submitted) when this condition matches. */
  showIf?: Condition;
  /**
   * Eligibility rule: if the answer is one of these values the patient cannot
   * continue online and sees `message` (only replicate where the reference has it).
   */
  stopIf?: { anyOf: string[]; message: string };
}

export interface Questionnaire {
  id: string;
  version: string;
  verified: boolean;
  questions: Question[];
}

export type ServiceIcon =
  | "pill"
  | "repeat"
  | "package"
  | "stethoscope"
  | "syringe"
  | "shield"
  | "thermometer"
  | "clipboard";

export interface Service {
  id: string;
  slug: string;
  name: string;
  category: CategoryId;
  icon: ServiceIcon;
  summary: string;
  description: string;
  eligibility?: string[];
  instructions?: string[];
  /** true → user picks a slot; false → information-only submission */
  appointmentRequired: boolean;
  /** display only; server uses the Services sheet */
  durationMinutes?: number;
  /** ask for the Ontario health card number */
  askHealthCard?: boolean;
  questionnaire?: Questionnaire;
  /** sub-services (e.g. individual minor ailments) share the parent questionnaire */
  subServices?: { id: string; name: string }[];
}

export type CategoryId = "prescriptions" | "vaccinations" | "clinical";

export const categories: { id: CategoryId; name: string; blurb: string }[] = [
  { id: "prescriptions", name: "Prescriptions", blurb: "Refills, transfers and pickups without the wait." },
  { id: "vaccinations", name: "Vaccinations", blurb: "Seasonal and routine immunizations by our pharmacists." },
  { id: "clinical", name: "Pharmacist Care", blurb: "Assessments and prescribing for common conditions." },
];

/* ------------------------------------------------------------------ */
/* Shared question blocks                                              */
/* ------------------------------------------------------------------ */

const vaccineScreening: Question[] = [
  {
    id: "unwell_today",
    label: "Are you feeling unwell today or do you have a fever?",
    type: "yesno",
    required: true,
    stopIf: {
      anyOf: ["Yes"],
      message:
        "Please wait until you are feeling better before getting vaccinated. Call the pharmacy if you have any questions.",
    },
  },
  {
    id: "allergies",
    label: "Do you have any allergies to vaccines, vaccine ingredients, eggs, latex or medications?",
    type: "yesno",
    required: true,
  },
  {
    id: "allergy_details",
    label: "Please describe the allergy and the reaction.",
    type: "textarea",
    required: true,
    showIf: { questionId: "allergies", anyOf: ["Yes"] },
  },
  {
    id: "prior_reaction",
    label: "Have you ever had a serious reaction after receiving a vaccine?",
    type: "yesno",
    required: true,
  },
  {
    id: "immunocompromised",
    label: "Do you have a condition or take medication that weakens your immune system?",
    type: "yesno",
    required: true,
  },
  {
    id: "pregnant",
    label: "Are you pregnant or breastfeeding?",
    type: "single",
    required: true,
    options: ["Yes", "No", "Not applicable"],
  },
  {
    id: "recent_vaccine",
    label: "Have you received any other vaccine in the last 14 days?",
    type: "yesno",
    required: true,
  },
];

/* ------------------------------------------------------------------ */
/* Services                                                            */
/* ------------------------------------------------------------------ */

export const services: Service[] = [
  {
    id: "rx-refill",
    slug: "prescription-refill",
    name: "Prescription Refill",
    category: "prescriptions",
    icon: "repeat",
    summary: "Request a refill on an existing prescription and we'll have it ready.",
    description:
      "Submit your refill request online. Our pharmacy team will review it, contact your prescriber if authorization is needed, and let you know when it is ready for pickup.",
    instructions: [
      "Have your prescription (Rx) number or medication name handy.",
      "We will call you if we need more information or a new prescription from your doctor.",
    ],
    appointmentRequired: false,
    questionnaire: {
      id: "rx-refill",
      version: "1.0",
      verified: false,
      questions: [
        {
          id: "rx_numbers",
          label: "Prescription (Rx) number(s) or medication name(s)",
          type: "textarea",
          required: true,
          placeholder: "e.g. Rx 1234567, or Atorvastatin 20 mg",
        },
        {
          id: "pickup_method",
          label: "How would you like to receive your medication?",
          type: "single",
          required: true,
          options: ["Pickup in store", "Delivery"],
        },
        {
          id: "preferred_date",
          label: "Preferred pickup / delivery date",
          type: "date",
        },
        { id: "notes", label: "Anything else we should know?", type: "textarea" },
      ],
    },
  },
  {
    id: "rx-transfer",
    slug: "prescription-transfer",
    name: "Prescription Transfer",
    category: "prescriptions",
    icon: "pill",
    summary: "Move your prescriptions to Renew Toronto Pharmacy in a few minutes.",
    description:
      "Tell us where your prescriptions are now and we'll handle the transfer directly with your current pharmacy.",
    appointmentRequired: false,
    questionnaire: {
      id: "rx-transfer",
      version: "1.0",
      verified: false,
      questions: [
        { id: "current_pharmacy", label: "Current pharmacy name", type: "text", required: true },
        { id: "current_pharmacy_phone", label: "Current pharmacy phone number", type: "text", required: true },
        {
          id: "transfer_scope",
          label: "Which prescriptions would you like to transfer?",
          type: "single",
          required: true,
          options: ["All prescriptions", "Specific prescriptions only"],
        },
        {
          id: "transfer_list",
          label: "List the prescriptions to transfer",
          type: "textarea",
          required: true,
          showIf: { questionId: "transfer_scope", anyOf: ["Specific prescriptions only"] },
        },
      ],
    },
  },
  {
    id: "med-pickup",
    slug: "medication-pickup",
    name: "Medication Pickup",
    category: "prescriptions",
    icon: "package",
    summary: "Let us know when you're coming so your order is ready.",
    description: "Schedule a pickup for a prescription that is already being prepared.",
    appointmentRequired: false,
    questionnaire: {
      id: "med-pickup",
      version: "1.0",
      verified: false,
      questions: [
        { id: "medications", label: "Medication(s) or Rx number(s)", type: "textarea", required: true },
        { id: "pickup_date", label: "Preferred pickup date", type: "date", required: true },
      ],
    },
  },
  {
    id: "flu-shot",
    slug: "flu-shot",
    name: "Flu Shot",
    category: "vaccinations",
    icon: "syringe",
    summary: "Book your seasonal influenza vaccine with a pharmacist.",
    description:
      "Publicly funded flu vaccines are available for eligible Ontario residents aged 2 and older. Book a time that works for you.",
    eligibility: ["Ontario residents aged 2 and older", "Bring your Ontario health card"],
    instructions: ["Wear a short-sleeved top.", "Plan to wait 15 minutes after your vaccine."],
    appointmentRequired: true,
    durationMinutes: 15,
    askHealthCard: true,
    questionnaire: { id: "flu-shot", version: "1.0", verified: false, questions: vaccineScreening },
  },
  {
    id: "covid-vaccine",
    slug: "covid-19-vaccine",
    name: "COVID-19 Vaccine",
    category: "vaccinations",
    icon: "shield",
    summary: "Book your COVID-19 vaccine or booster dose.",
    description: "Stay protected with an updated COVID-19 vaccine administered by our pharmacists.",
    eligibility: ["Eligibility follows current Ontario Ministry of Health guidance"],
    instructions: ["Bring your Ontario health card.", "Plan to wait 15 minutes after your vaccine."],
    appointmentRequired: true,
    durationMinutes: 15,
    askHealthCard: true,
    questionnaire: {
      id: "covid-vaccine",
      version: "1.0",
      verified: false,
      questions: [
        {
          id: "previous_covid_vaccine",
          label: "Have you received a COVID-19 vaccine before?",
          type: "yesno",
          required: true,
        },
        {
          id: "last_dose_date",
          label: "Date of your most recent COVID-19 vaccine dose",
          type: "date",
          required: true,
          showIf: { questionId: "previous_covid_vaccine", anyOf: ["Yes"] },
        },
        {
          id: "recent_infection",
          label: "Have you tested positive for COVID-19 in the last 3 months?",
          type: "yesno",
          required: true,
        },
        ...vaccineScreening,
      ],
    },
  },
  {
    id: "minor-ailments",
    slug: "minor-ailments",
    name: "Minor Ailments",
    category: "clinical",
    icon: "thermometer",
    summary: "Get assessed and, if appropriate, prescribed treatment by a pharmacist.",
    description:
      "Ontario pharmacists can assess and prescribe for a range of common conditions. The assessment is free with a valid Ontario health card.",
    eligibility: ["Valid Ontario health card for publicly funded assessments"],
    appointmentRequired: true,
    durationMinutes: 15,
    askHealthCard: true,
    subServices: [
      { id: "acne", name: "Acne (mild)" },
      { id: "allergic-rhinitis", name: "Allergic rhinitis (hay fever)" },
      { id: "candidal-stomatitis", name: "Oral thrush" },
      { id: "canker-sores", name: "Canker sores" },
      { id: "cold-sores", name: "Cold sores" },
      { id: "conjunctivitis", name: "Pink eye (conjunctivitis)" },
      { id: "dermatitis", name: "Dermatitis (eczema)" },
      { id: "diaper-dermatitis", name: "Diaper rash" },
      { id: "dysmenorrhea", name: "Menstrual cramps" },
      { id: "gerd", name: "Acid reflux (GERD)" },
      { id: "hemorrhoids", name: "Hemorrhoids" },
      { id: "impetigo", name: "Impetigo" },
      { id: "insect-bites", name: "Insect bites & hives" },
      { id: "musculoskeletal", name: "Sprains & strains" },
      { id: "nausea-pregnancy", name: "Nausea & vomiting of pregnancy" },
      { id: "pinworms", name: "Pinworms & threadworms" },
      { id: "tick-bites", name: "Tick bites (Lyme prevention)" },
      { id: "uti", name: "Urinary tract infection (uncomplicated)" },
      { id: "vaginal-candidiasis", name: "Vaginal yeast infection" },
    ],
    questionnaire: {
      id: "minor-ailments",
      version: "1.0",
      verified: false,
      questions: [
        {
          id: "symptoms",
          label: "Briefly describe your symptoms",
          type: "textarea",
          required: true,
        },
        {
          id: "symptom_duration",
          label: "How long have you had these symptoms?",
          type: "select",
          required: true,
          options: ["Less than 2 days", "2–7 days", "1–2 weeks", "More than 2 weeks"],
        },
        { id: "tried_treatment", label: "Have you tried any treatment already?", type: "yesno", required: true },
        {
          id: "treatment_details",
          label: "What did you try, and did it help?",
          type: "textarea",
          showIf: { questionId: "tried_treatment", anyOf: ["Yes"] },
        },
        { id: "current_meds", label: "Current medications (including over-the-counter)", type: "textarea" },
        { id: "allergies", label: "Do you have any medication allergies?", type: "yesno", required: true },
        {
          id: "allergy_details",
          label: "Please list your medication allergies",
          type: "textarea",
          required: true,
          showIf: { questionId: "allergies", anyOf: ["Yes"] },
        },
      ],
    },
  },
  {
    id: "consultation",
    slug: "pharmacist-consultation",
    name: "Pharmacist Consultation",
    category: "clinical",
    icon: "stethoscope",
    summary: "One-on-one time with a pharmacist to review your medications or health concerns.",
    description:
      "Book a private consultation for a medication review, new-medication questions, or general health advice.",
    appointmentRequired: true,
    durationMinutes: 30,
    questionnaire: {
      id: "consultation",
      version: "1.0",
      verified: false,
      questions: [
        {
          id: "reason",
          label: "What would you like to discuss?",
          type: "multi",
          required: true,
          options: ["Medication review", "New medication", "Side effects", "Chronic condition", "Other"],
        },
        {
          id: "reason_other",
          label: "Please describe",
          type: "text",
          required: true,
          showIf: { questionId: "reason", anyOf: ["Other"] },
        },
      ],
    },
  },
];

export function getService(slugOrId: string): Service | undefined {
  return services.find((s) => s.slug === slugOrId || s.id === slugOrId);
}

/** Returns the questions currently visible for the given answers (conditional logic). */
export function visibleQuestions(q: Questionnaire | undefined, answers: Record<string, unknown>): Question[] {
  if (!q) return [];
  return q.questions.filter((question) => isVisible(question, answers));
}

export function isVisible(question: Question, answers: Record<string, unknown>): boolean {
  if (!question.showIf) return true;
  const v = answers[question.showIf.questionId];
  if (Array.isArray(v)) return v.some((x) => question.showIf!.anyOf.includes(String(x)));
  return v != null && question.showIf.anyOf.includes(String(v));
}
