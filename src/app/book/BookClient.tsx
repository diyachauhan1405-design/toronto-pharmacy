"use client";
import { useSearchParams } from "next/navigation";
import { BookingFlow } from "@/components/booking/BookingFlow";

export function BookClient() {
  const params = useSearchParams();
  const service = params.get("service") ?? undefined;
  const condition = params.get("condition") ?? undefined;
  return <BookingFlow key={`${service}-${condition}`} initialService={service} initialCondition={condition} />;
}
