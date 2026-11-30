import { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const Card = ({ className, ...rest }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("rounded-xl bg-white p-5 shadow-card", className)} {...rest} />
);

export const StatCard = ({ label, value, hint }: { label: string; value: string | number; hint?: string }) => (
  <Card>
    <p className="text-sm text-ink-soft">{label}</p>
    <p className="mt-1 text-3xl font-semibold tracking-tight">{value}</p>
    {hint && <p className="mt-1 text-xs text-ink-faint">{hint}</p>}
  </Card>
);
