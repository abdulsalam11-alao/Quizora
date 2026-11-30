// Dev-only page to eyeball every UI primitive. Hidden in production builds (see App.tsx).
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, StatCard } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { useToast } from "@/context/ToastContext";

export default function DesignKit() {
  const { toast } = useToast();
  const [name, setName] = useState("");
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12">
      <h1 className="text-2xl font-semibold">UI kit</h1>
      <div className="flex flex-wrap gap-3">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Delete</Button>
        <Button loading>Saving</Button>
        <Button onClick={() => toast("Quiz generated", "success")}>Show toast</Button>
        <Button variant="secondary" onClick={() => toast("Could not read that PDF", "error")}>Error toast</Button>
      </div>
      <Card className="max-w-sm">
        <Input label="Your name" placeholder="e.g. Amina" value={name} onChange={(e) => setName(e.target.value)} error={name.length > 60 ? "Use 60 characters or fewer" : undefined} />
      </Card>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Quizzes completed" value={12} />
        <StatCard label="Average score" value="74%" />
        <Card><Skeleton className="h-4 w-24" /><Skeleton className="mt-3 h-8 w-16" /></Card>
      </div>
      <EmptyState title="No quizzes yet" description="Upload a PDF and Quizora will turn it into practice questions." action={<Button>Upload a PDF</Button>} />
      <ErrorState message="We couldn't load your quizzes." onRetry={() => toast("Retrying…")} />
    </div>
  );
}
