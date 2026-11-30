import { Card } from "@/components/ui/Card";

// Replaced page by page in later phases.
export default function Placeholder({ title, phase }: { title: string; phase: number }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <Card>
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-ink-soft">Not built yet. This page is planned for Phase {phase}.</p>
      </Card>
    </div>
  );
}
