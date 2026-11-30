import { InputHTMLAttributes, forwardRef, useId } from "react";
import { cn } from "@/lib/cn";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, Props>(({ label, error, className, id, ...rest }, ref) => {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-ink">{label}</label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={!!error}
        aria-describedby={error ? `${inputId}-err` : undefined}
        className={cn(
          "h-11 w-full rounded-lg border bg-white px-3 text-sm placeholder:text-slate-500 dark:placeholder:text-slate-400 transition-shadow",
          error ? "border-red-400" : "border-line focus:border-brand-500",
          "focus:outline-none focus:ring-4 focus:ring-brand-100",
          className
        )}
        {...rest}
      />
      {error && <p id={`${inputId}-err`} className="text-sm text-red-600">{error}</p>}
    </div>
  );
});
Input.displayName = "Input";
