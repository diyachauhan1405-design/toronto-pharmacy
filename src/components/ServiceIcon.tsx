import { Pill, Repeat, Package, Stethoscope, Syringe, ShieldCheck, Thermometer, ClipboardList } from "lucide-react";
import type { ServiceIcon as IconName } from "@/config/services";

const map = {
  pill: Pill,
  repeat: Repeat,
  package: Package,
  stethoscope: Stethoscope,
  syringe: Syringe,
  shield: ShieldCheck,
  thermometer: Thermometer,
  clipboard: ClipboardList,
} as const;

export function ServiceIcon({ name, className = "size-6" }: { name: IconName; className?: string }) {
  const Icon = map[name];
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}
