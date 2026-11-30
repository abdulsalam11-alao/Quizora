import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";

const steps = [
  { number: "01", title: "Bring your notes", description: "Choose a study PDF when uploads are available. Quizora works from the material you provide.", icon: "file" as const },
  { number: "02", title: "Make it yours", description: "Choose question styles and a difficulty that match the way you want to practise.", icon: "target" as const },
  { number: "03", title: "Learn by doing", description: "Work through focused questions, check your understanding, and come back for another round.", icon: "book" as const },
];

const features = [
  { title: "Grounded in your material", description: "Practise from your own study notes instead of generic question banks.", icon: "file" as const },
  { title: "Your pace, your format", description: "Choose objectives, theory, or a mix, with a difficulty that suits your session.", icon: "target" as const },
  { title: "Made for real learning", description: "Review explanations and suggested answers to understand the why, not just the score.", icon: "spark" as const },
];

function ProcessPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[470px]">
      <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-brand-100/80 via-white/20 to-accent-100/80 blur-2xl" />
      <div className="relative rounded-3xl border border-white/80 bg-white/90 p-5 shadow-pop backdrop-blur sm:p-7">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-red-50 text-red-600">
              <Icon name="file" className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">Your study material</p>
              <p className="mt-0.5 text-xs text-ink-faint">PDF notes, lectures, and more</p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">Your content</span>
        </div>
        <div className="py-5">
          <div className="mb-3 flex items-center justify-between text-xs font-medium text-ink-soft">
            <span>From reading</span><span>To active recall</span>
          </div>
          <div className="relative h-2 rounded-full bg-slate-100">
            <div className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-gradient-to-r from-brand-400 to-accent-500" />
            <span className="absolute left-1/2 top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-brand-100 bg-white text-brand-600 shadow-sm">
              <Icon name="spark" className="h-4 w-4" />
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-brand-100 bg-brand-50/70 p-3.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-brand-600">Question styles</p>
            <p className="mt-2 text-sm font-semibold text-ink">Objectives + theory</p>
          </div>
          <div className="rounded-xl border border-line bg-slate-50 p-3.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-ink-faint">Built for</p>
            <p className="mt-2 text-sm font-semibold text-ink">Practice, not exams</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-3 text-xs leading-5 text-emerald-800">
          <Icon name="check" className="h-4 w-4 shrink-0" />
          <span>Stay curious. Build confidence one question at a time.</span>
        </div>
      </div>
      <div className="absolute -bottom-5 -left-3 hidden items-center gap-2 rounded-xl border border-line bg-white px-3 py-2.5 shadow-card sm:flex">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent-50 text-accent-600">
          <Icon name="clock" className="h-4 w-4" />
        </span>
        <span className="text-xs font-medium text-ink">Study in your own time</span>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-gradient-to-b from-brand-50/80 via-white to-canvas">
        <div className="pointer-events-none absolute -right-36 -top-32 -z-10 h-[520px] w-[520px] rounded-full bg-accent-100/50 blur-3xl" />
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:py-20 lg:grid-cols-[1.05fr_.95fr] lg:gap-10 lg:py-24">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white/80 px-3 py-1.5 text-xs font-medium text-brand-700 shadow-sm">
              <Icon name="spark" className="h-3.5 w-3.5" />
              A smarter way to study
            </div>
            <h1 className="mt-6 max-w-2xl text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Turn your notes into <span className="bg-gradient-to-r from-brand-600 to-accent-600 bg-clip-text text-transparent">your next best quiz.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-ink-soft sm:text-lg sm:leading-8">
              Make revision feel less like rereading. Quizora helps you practise what you’re learning with questions built from your own study material.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/start"><Button size="lg" className="w-full sm:w-auto">Start practising <Icon name="arrow" className="h-4 w-4" /></Button></Link>
              <a href="#how-it-works"><Button variant="secondary" size="lg" className="w-full sm:w-auto">See how it works</Button></a>
            </div>
            <p className="mt-4 text-xs text-ink-faint">Create an account or continue as a guest · No email required</p>
          </div>
          <ProcessPreview />
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20 px-4 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">How it works</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">A little structure goes a long way.</h2>
            <p className="mt-4 text-sm leading-6 text-ink-soft sm:text-base">Go from study material to a more active way of learning in a few simple steps.</p>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {steps.map((step) => (
              <Card key={step.number} className="relative overflow-hidden p-6 transition-transform hover:-translate-y-1">
                <span className="absolute right-5 top-4 text-4xl font-semibold tracking-tight text-slate-100">{step.number}</span>
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon name={step.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink-soft">{step.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-20 border-y border-line bg-white px-4 py-20 sm:py-24">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Made for your learning</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Practice with purpose.</h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-ink-soft sm:text-base sm:leading-7">
              Whether you’re preparing for class or exploring a topic on your own, Quizora makes it easier to turn passive reading into active recall.
            </p>
            <Link to="/start" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:text-brand-800">
              Create an account or continue as a guest <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {features.map((feature, index) => (
              <Card key={feature.title} className={index === 0 ? "sm:col-span-2" : ""}>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon name={feature.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-ink-soft">{feature.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-16 sm:py-20">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 rounded-2xl bg-gradient-to-r from-brand-700 to-brand-600 px-6 py-9 text-white sm:flex-row sm:px-10">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Ready to make studying stick?</h2>
            <p className="mt-2 text-sm text-brand-100">Sign in or create your account to start practising.</p>
          </div>
          <Link to="/start"><Button variant="secondary" size="lg" className="shrink-0">Start practising <Icon name="arrow" className="h-4 w-4" /></Button></Link>
        </div>
      </section>
    </>
  );
}
