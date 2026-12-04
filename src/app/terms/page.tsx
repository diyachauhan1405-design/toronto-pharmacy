import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { pharmacy } from "@/config/pharmacy";

export const metadata: Metadata = { title: "Terms of Use", alternates: { canonical: "/terms/" } };

// DRAFT — must be reviewed and approved by the pharmacy before launch.
export default function TermsPage() {
  return (
    <Prose title="Terms of Use" updated="Draft — pending pharmacy approval">
      <p>By using this website you agree to these terms.</p>
      <h2>Not for emergencies</h2>
      <p>This website is not for medical emergencies. If you have an emergency, call 911 or go to the nearest emergency department.</p>
      <h2>Online requests and appointments</h2>
      <p>
        Submitting a request does not guarantee that a prescription will be filled or a treatment provided. A pharmacist will
        review your information and may contact you. Appointment times are in Toronto (Eastern) time.
      </p>
      <h2>Changes and cancellations</h2>
      <p>To cancel or change an appointment, please call us at {pharmacy.phone}.</p>
      <h2>Accuracy</h2>
      <p>Please make sure the information you provide is accurate and complete.</p>
    </Prose>
  );
}
