import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { DashboardData, getDashboard } from "@/services/dashboard";
import AppHeader from "@/components/layout/AppHeader";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function DashboardLoading() {
  return (
    <div className="space-y-7" aria-label="Loading your dashboard">
      <div><Skeleton className="h-3 w-24" /><Skeleton className="mt-3 h-9 w-72" /><Skeleton className="mt-3 h-4 w-80 max-w-full" /></div>
      <div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div>
      <Skeleton className="h-60" />
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getDashboard());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "We couldn’t load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:py-11">
        {loading ? <DashboardLoading /> : error ? (
          <ErrorState message={error} onRetry={() => void loadDashboard()} />
        ) : data ? (
          <div className="space-y-8">
            <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-sm font-medium text-brand-700">Your dashboard</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Welcome, {user?.name}.</h1>
                <p className="mt-2 text-sm text-ink-soft sm:text-base">A little practice today can make a big difference tomorrow.</p>
              </div>
              <div className="flex flex-col items-start gap-2 sm:items-end">
                <div className="flex flex-wrap gap-2">
                  <Link to="/app/documents"><Button><Icon name="file" className="h-4 w-4" /> Upload a PDF</Button></Link>
                  <Link to="/app/quizzes"><Button variant="secondary">My quizzes</Button></Link>
                  <Link to="/app/analytics"><Button variant="secondary">Learning insights</Button></Link>
                </div>
              </div>
            </section>

            <section aria-label="Learning statistics" className="grid gap-4 sm:grid-cols-3">
              <Card className="relative overflow-hidden">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-ink-soft">Quizzes completed</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight">{data.stats.quizzesCompleted}</p>
                    <p className="mt-1 text-xs text-ink-faint">Submitted practice attempts</p>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon name="book" className="h-5 w-5" /></span>
                </div>
              </Card>
              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-ink-soft">Average quiz score</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight">{data.stats.averageScore === null ? "—" : `${Math.round(data.stats.averageScore)}%`}</p>
                    <p className="mt-1 text-xs text-ink-faint">Objective scores and reviewed theory rubrics</p>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><Icon name="target" className="h-5 w-5" /></span>
                </div>
              </Card>
              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-ink-soft">Quizzes generated</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight">{data.stats.quizzesGenerated}</p>
                    <p className="mt-1 text-xs text-ink-faint">Practice sets in your library</p>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-50 text-accent-600"><Icon name="spark" className="h-5 w-5" /></span>
                </div>
              </Card>
            </section>

            <section>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Recent quizzes</h2>
                  <p className="mt-1 text-sm text-ink-soft">Your latest submitted practice attempts.</p>
                </div>
                {data.recentAttempts.length > 0 && <span className="text-xs text-ink-faint">Showing {data.recentAttempts.length}</span>}
              </div>
              {data.recentAttempts.length === 0 ? (
                <EmptyState
                  title="Your first quiz is just ahead"
                  description="Once you upload study material and complete a practice quiz, your attempts and results will appear here."
                  action={<Link to="/app/documents"><Button variant="secondary">Upload your first PDF</Button></Link>}
                />
              ) : (
                <div className="space-y-3">
                  {data.recentAttempts.map((attempt) => (
                    <Card key={attempt.id} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                          <Icon name="file" className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold">{attempt.documentName}</h3>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-faint">
                            <span>{attempt.questionType === "mcq" ? "Objectives" : attempt.questionType === "theory" ? "Theory" : "Mixed"}</span>
                            <span aria-hidden="true">·</span><span className="capitalize">{attempt.difficulty}</span>
                            <span aria-hidden="true">·</span><span>{formatDate(attempt.submittedAt)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize text-ink-soft">
                          {attempt.scorePercent === null ? "Self-review" : `${Math.round(attempt.scorePercent)}%`}
                        </span>
                        <Link to={`/app/quizzes/${attempt.quizId}`} className="text-xs font-medium text-brand-700 hover:text-brand-800">Review results</Link>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </section>

            <Card className="flex items-start gap-4 border border-brand-100 bg-brand-50/60 shadow-none">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-brand-600"><Icon name="spark" className="h-5 w-5" /></span>
              <div>
                <h2 className="text-sm font-semibold text-brand-900">A note about your guest session</h2>
                <p className="mt-1 text-sm leading-6 text-brand-800">Your progress is tied to this browser session. Keep using this browser to return to your study space.</p>
              </div>
            </Card>
          </div>
        ) : null}
      </main>
    </div>
  );
}
