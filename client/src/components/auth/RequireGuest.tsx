import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

export function RequireGuest({ children }: { children: ReactNode }) {
  const { status, error, refresh } = useAuth();

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10" aria-label="Checking your session">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <Card>
          <h1 className="text-lg font-semibold">We couldn’t check your session</h1>
          <p className="mt-2 text-sm text-ink-soft">{error}</p>
          <Button className="mt-5" onClick={() => void refresh()}>Try again</Button>
        </Card>
      </div>
    );
  }

  if (status === "anonymous") return <Navigate to="/start" replace />;
  return <>{children}</>;
}
