import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppHeader from "@/components/layout/AppHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { QuizListItem, QuizListPagination, listQuizzes } from "@/services/quizzes";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<QuizListItem[]>([]);
  const [pagination, setPagination] = useState<QuizListPagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listQuizzes(page);
      setQuizzes(result.quizzes);
      setPagination(result.pagination);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "We couldn’t load your quizzes.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadQuizzes();
  }, [loadQuizzes]);

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader />
      <main className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:py-11">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-brand-700">Your practice history</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">My quizzes</h1>
            <p className="mt-2 text-sm text-ink-soft">Continue an attempt, review your results, or revisit a completed quiz.</p>
          </div>
          <Link to="/app/documents"><Button><Icon name="spark" className="h-4 w-4" /> Create a quiz</Button></Link>
        </section>

        {loading ? (
          <div className="space-y-3" aria-label="Loading quizzes"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadQuizzes()} />
        ) : quizzes.length === 0 ? (
          <EmptyState
            title="No quizzes yet"
            description="Generate questions from one of your processed study documents to start your practice history."
            action={<Link to="/app/documents"><Button variant="secondary">Choose a study document</Button></Link>}
          />
        ) : (
          <div className="space-y-5">
            <div className="space-y-3">
              {quizzes.map((quiz) => (
                <Card key={quiz.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                      <Icon name="book" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-ink">{quiz.focusTopic ? `${quiz.focusTopic} · ${quiz.documentName}` : quiz.documentName}</h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-faint">
                        <span>{quiz.questionCount} questions</span><span aria-hidden="true">·</span>
                        <span className="capitalize">{quiz.questionType === "mcq" ? "Objective" : quiz.questionType}</span><span aria-hidden="true">·</span>
                        <span className="capitalize">{quiz.difficulty}</span><span aria-hidden="true">·</span>
                        <span>{quiz.mode === "exam" ? "Timed exam" : "Practice"}</span><span aria-hidden="true">·</span>
                        <span>{formatDate(quiz.createdAt)}</span>
                      </div>
                      {quiz.latestAttempt?.scorePercent !== null && quiz.latestAttempt?.scorePercent !== undefined && (
                        <p className="mt-2 text-xs font-medium text-ink-soft">Latest score: {Math.round(quiz.latestAttempt.scorePercent)}%</p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                      quiz.status === "completed" ? "bg-emerald-50 text-emerald-700" :
                        quiz.status === "in_progress" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-ink-soft"
                    }`}>
                      {quiz.status === "completed" ? "Completed" : quiz.status === "in_progress" ? "In progress" : "Not started"}
                    </span>
                    <Link to={`/app/quizzes/${quiz.id}`}>
                      <Button variant={quiz.status === "completed" ? "secondary" : "primary"} size="sm">
                        {quiz.status === "completed" ? "Review results" : quiz.status === "in_progress" ? "Continue" : "Start quiz"}
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
            {pagination && pagination.pages > 1 && (
              <nav className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between" aria-label="Quiz history pagination">
                <p className="text-sm text-ink-soft" aria-live="polite">
                  Page {pagination.page} of {pagination.pages} · {pagination.total} quizzes
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    disabled={loading || page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={loading || page >= pagination.pages}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Next
                  </Button>
                </div>
              </nav>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
