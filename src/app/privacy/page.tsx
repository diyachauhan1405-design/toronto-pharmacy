import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { pharmacy } from "@/config/pharmacy";

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy/" } };

// DRAFT — must be reviewed and approved by the pharmacy (and its privacy officer) before launch.
export default function PrivacyPage() {
  return (
    <Prose title="Privacy Policy" updated="Draft — pending pharmacy approval">
      <p>
        {pharmacy.name} is a health information custodian under Ontario's Personal Health Information Protection Act,
        2004 (PHIPA). This policy explains how we handle the information you provide through this website.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>Identification and contact details: name, date of birth, phone number, email address and, where needed, your Ontario health card number.</li>
        <li>Your answers to the questionnaire for the service you select.</li>
        <li>Appointment details, if you book an appointment.</li>
      </ul>
      <h2>How we use it</h2>
      <p>Only to provide the service you request, to contact you about it, and to keep the clinical records we are required to keep.</p>
      <h2>How it is stored</h2>
      <p>
        Submissions are sent over an encrypted (HTTPS) connection and stored in access-restricted systems available only to
        authorised pharmacy staff. Your answers are not stored in your browser, are not placed in web addresses, and are not
        shared with analytics or advertising services.
      </p>
      <h2>Your rights</h2>
      <p>You may request access to or correction of your personal health information, or withdraw consent, by contacting us at {pharmacy.phone}.</p>
      <h2>Retention</h2>
      <p>Records are retained for the period required by Ontario pharmacy regulations and then securely destroyed.</p>
      <h2>Questions or complaints</h2>
      <p>Contact our privacy officer at {pharmacy.phone}. You may also contact the Information and Privacy Commissioner of Ontario.</p>
    </Prose>
  );
}
