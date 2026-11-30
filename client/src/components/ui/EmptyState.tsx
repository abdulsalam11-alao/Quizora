import { ReactNode } from "react";

interface Props { title: string; description: string; action?: ReactNode }

export const EmptyState = ({ title, description, action }: Props) => (
  <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white/60 px-6 py-12 text-center">
    <h3 className="text-base font-semibold">{title}</h3>
    <p className="mt-1 max-w-sm text-sm text-ink-soft">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ErrorState = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
    <p>{message}</p>
    {onRetry && (
      <button onClick={onRetry} className="mt-2 font-medium underline underline-offset-2">Try again</button>
    )}
  </div>
);
