import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppHeader from "@/components/layout/AppHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAnalytics, LearningAnalytics } from "@/services/analytics";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(value));
}

export default function AnalyticsPage() {
  const [data, setData] = useState<LearningAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getAnalytics());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "We couldn’t load your learning insights.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:py-11">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-brand-700">Your learning patterns</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Performance & revision</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-soft">
              Spot topics that need more practice and build a revision quiz around them.
            </p>
          </div>
          <Link to="/app/quizzes"><Button variant="secondary">Quiz history</Button></Link>
        </section>

        {loading ? (
          <div className="space-y-4" aria-label="Loading analytics">
            <div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
            <Skeleton className="h-64" />
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadAnalytics()} />
        ) : data ? (
          <>
            <section aria-label="Performance summary" className="grid gap-4 sm:grid-cols-3">
              <Card>
                <p className="text-sm text-ink-soft">Completed attempts</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight">{data.summary.completedAttempts}</p>
                <p className="mt-1 text-xs text-ink-faint">{data.summary.quizzesGenerated} quizzes generated</p>
              </Card>
              <Card>
                <p className="text-sm text-ink-soft">Average overall score</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight">
                  {data.summary.averageScore === null ? "—" : `${Math.round(data.summary.averageScore)}%`}
                </p>
                <p className="mt-1 text-xs text-ink-faint">Theory included after self-review</p>
              </Card>
              <Card>
                <p className="text-sm text-ink-soft">Theory self-reviews</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight">{data.summary.theoryReviews}</p>
                <p className="mt-1 text-xs text-ink-faint">
                  Objective average {data.summary.averageObjectiveScore === null ? "—" : `${Math.round(data.summary.averageObjectiveScore)}%`}
                </p>
              </Card>
            </section>

            <section className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
              <div>
                <div className="mb-4">
                  <h2 className="text-lg font-semibold">Topics to revisit</h2>
                  <p className="mt-1 text-sm text-ink-soft">Based on incorrect objective answers and your theory rubric reviews.</p>
                </div>
                {data.weakTopics.length === 0 ? (
                  <EmptyState
                    title="No weak topics identified yet"
                    description="Complete quizzes and self-review theory answers. Topic insights will appear as results accumulate."
                    action={<Link to="/app/quizzes"><Button variant="secondary">Open quiz history</Button></Link>}
                  />
                ) : (
                  <div className="space-y-3">
                    {data.weakTopics.map((topic) => (
                      <Card key={`${topic.topic}-${topic.quizId}`} className="p-4 sm:p-5">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <div className="min-w-0">
                            <h3 className="font-semibold">{topic.topic}</h3>
                            <p className="mt-1 text-xs text-ink-faint">
                              {topic.accuracy}% accuracy across {topic.questionsReviewed} {topic.questionsReviewed === 1 ? "marking point" : "questions/marking points"} · {topic.documentName}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Needs revision</span>
                        </div>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={`${topic.topic} accuracy`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={topic.accuracy}>
                          <div className="h-full rounded-full bg-amber-500" style={{ width: `${topic.accuracy}%` }} />
                        </div>
                        <div className="mt-4">
                          {topic.documentId ? (
                            <Link to={`/app/generate?documentId=${encodeURIComponent(topic.documentId)}&topic=${encodeURIComponent(topic.topic)}`}>
                              <Button size="sm"><Icon name="spark" className="h-4 w-4" /> Generate focused revision</Button>
                            </Link>
                          ) : (
                            <Link to={`/app/quizzes/${topic.quizId}`}>
                              <Button size="sm" variant="secondary">Review source quiz</Button>
                            </Link>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-4">
                  <h2 className="text-lg font-semibold">Recent performance</h2>
                  <p className="mt-1 text-sm text-ink-soft">Your latest submitted attempts.</p>
                </div>
                {data.performanceTrend.length === 0 ? (
                  <EmptyState title="No results yet" description="Your submitted quiz scores will appear here." />
                ) : (
                  <div className="space-y-3">
                    {data.performanceTrend.map((attempt) => (
                      <Link key={attempt.attemptId} to={`/app/quizzes/${attempt.quizId}`} className="block">
                        <Card className="p-4 transition-colors hover:border-brand-200">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-semibold">{attempt.documentName}</h3>
                              <p className="mt-1 text-xs text-ink-faint">
                                {formatDate(attempt.submittedAt)} · {attempt.questionType === "mcq" ? "Objective" : attempt.questionType} · <span className="capitalize">{attempt.difficulty}</span>
                              </p>
                            </div>
                            <span className="shrink-0 text-sm font-semibold text-brand-700">
                              {attempt.scorePercent === null ? "Self-review" : `${Math.round(attempt.scorePercent)}%`}
                            </span>
                          </div>
                        </Card>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
