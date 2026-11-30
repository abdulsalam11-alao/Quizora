import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AppHeader from "@/components/layout/AppHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  AttemptAnswer,
  createQuizRetake,
  getQuiz,
  QuizAttempt,
  QuizDetail,
  QuizQuestion,
  saveAttemptAnswers,
  saveTheoryReview,
  startQuizAttempt,
  submitAttempt,
} from "@/services/quizzes";

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function getAnswer(answers: AttemptAnswer[], questionId: string) {
  return answers.find((answer) => answer.questionId === questionId);
}

function initializeReviews(quiz: QuizDetail, attempt: QuizAttempt) {
  const answersById = new Map(attempt.answers.map((answer) => [answer.questionId, answer]));
  return Object.fromEntries(
    quiz.questions
      .filter((question) => question.type === "theory")
      .map((question) => [
        question.id,
        answersById.get(question.id)?.markingGuideChecks
          ?? (question.markingGuide ?? []).map(() => false),
      ]),
  );
}

export default function QuizAttemptPage() {
  const { quizId = "" } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [answers, setAnswers] = useState<AttemptAnswer[]>([]);
  const [reviews, setReviews] = useState<Record<string, boolean[]>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const submitLock = useRef(false);
  const currentAnswers = useRef<AttemptAnswer[]>([]);
  const autoSubmit = useRef<() => void>(() => undefined);

  const loadQuiz = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getQuiz(quizId);
      setQuiz(result.quiz);
      setAttempt(result.attempt);
      setAnswers(result.attempt?.answers ?? []);
      if (result.attempt?.submittedAt) setReviews(initializeReviews(result.quiz, result.attempt));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "We couldn’t load this quiz.");
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    void loadQuiz();
  }, [loadQuiz]);

  useEffect(() => {
    currentAnswers.current = answers;
  }, [answers]);

  async function handleStart() {
    if (!quiz) return;
    setStarting(true);
    setError(null);
    try {
      const result = await startQuizAttempt(quiz.id);
      setQuiz(result.quiz);
      setAttempt(result.attempt);
      setAnswers(result.attempt.answers);
      currentAnswers.current = result.attempt.answers;
      setCurrentIndex(0);
      submitLock.current = false;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "We couldn’t start this quiz.");
    } finally {
      setStarting(false);
    }
  }

  const finishAttempt = useCallback(async () => {
    if (!quiz || !attempt || submitLock.current) return;
    submitLock.current = true;
    setConfirmingSubmit(false);
    setSubmitting(true);
    setError(null);
    try {
      await submitAttempt(quiz.id, attempt.id, currentAnswers.current);
      const result = await getQuiz(quiz.id);
      setQuiz(result.quiz);
      setAttempt(result.attempt);
      setAnswers(result.attempt?.answers ?? []);
      if (result.attempt) setReviews(initializeReviews(result.quiz, result.attempt));
      setCurrentIndex(0);
    } catch (requestError) {
      submitLock.current = false;
      setError(requestError instanceof Error ? requestError.message : "We couldn’t submit your quiz.");
    } finally {
      setSubmitting(false);
    }
  }, [attempt, quiz]);

  autoSubmit.current = () => { void finishAttempt(); };

  useEffect(() => {
    if (!attempt?.expiresAt || attempt.submittedAt) {
      setSecondsLeft(null);
      return;
    }

    const updateTime = () => {
      const remaining = Math.max(0, Math.ceil((new Date(attempt.expiresAt as string).getTime() - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) autoSubmit.current();
    };

    updateTime();
    const intervalId = window.setInterval(updateTime, 1000);
    return () => window.clearInterval(intervalId);
  }, [attempt?.expiresAt, attempt?.id, attempt?.submittedAt]);

  useEffect(() => {
    if (!quiz || !attempt?.startedAt || attempt.submittedAt) return;
    const timeoutId = window.setTimeout(() => {
      setIsSaving(true);
      setSaveMessage(null);
      void saveAttemptAnswers(quiz.id, attempt.id, currentAnswers.current)
        .then(() => setSaveMessage("All answers saved"))
        .catch((saveError: unknown) => {
          setSaveMessage(null);
          if (saveError instanceof Error && saveError.message.toLowerCase().includes("time has expired")) {
            autoSubmit.current();
          } else {
            setError(saveError instanceof Error ? saveError.message : "Your latest answer could not be saved.");
          }
        })
        .finally(() => setIsSaving(false));
    }, 500);
    return () => window.clearTimeout(timeoutId);
  }, [answers, attempt?.id, attempt?.startedAt, attempt?.submittedAt, quiz]);

  const answerById = useMemo(() => new Map(answers.map((answer) => [answer.questionId, answer])), [answers]);

  function updateAnswer(question: QuizQuestion, value: number | string) {
    setAnswers((current) => {
      const rest = current.filter((answer) => answer.questionId !== question.id);
      const answer: AttemptAnswer = question.type === "mcq"
        ? { questionId: question.id, selectedIndex: value as number }
        : { questionId: question.id, text: value as string };
      return [...rest, answer];
    });
  }

  async function handleSaveTheoryReview() {
    if (!quiz || !attempt) return;
    setSavingReview(true);
    setError(null);
    try {
      const result = await saveTheoryReview(
        quiz.id,
        attempt.id,
        quiz.questions
          .filter((question) => question.type === "theory")
          .map((question) => ({
            questionId: question.id,
            rubricScores: reviews[question.id] ?? (question.markingGuide ?? []).map(() => false),
          })),
      );
      setAttempt(result.attempt);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "We couldn’t save your self-review.");
    } finally {
      setSavingReview(false);
    }
  }

  async function handleRetake() {
    if (!quiz) return;
    setStarting(true);
    setError(null);
    try {
      const result = await createQuizRetake(quiz.id);
      navigate(`/app/quizzes/${result.quiz.id}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "We couldn’t create a retake.");
    } finally {
      setStarting(false);
    }
  }

  if (loading) {
    return <div className="min-h-screen bg-canvas"><AppHeader /><main className="mx-auto max-w-4xl space-y-4 px-4 py-8"><Skeleton className="h-28" /><Skeleton className="h-72" /></main></div>;
  }
  if (error && !quiz) {
    return <div className="min-h-screen bg-canvas"><AppHeader /><main className="mx-auto max-w-4xl px-4 py-8"><ErrorState message={error} onRetry={() => void loadQuiz()} /></main></div>;
  }
  if (!quiz) {
    return <div className="min-h-screen bg-canvas"><AppHeader /><main className="mx-auto max-w-4xl px-4 py-8"><EmptyState title="Quiz unavailable" description="This quiz may have been removed." action={<Link to="/app/quizzes"><Button variant="secondary">Back to quizzes</Button></Link>} /></main></div>;
  }

  const isComplete = Boolean(attempt?.submittedAt);
  const isActive = Boolean(attempt?.startedAt && !isComplete);
  const currentQuestion = quiz.questions[currentIndex];
  const answeredCount = quiz.questions.filter((question) => answerById.has(question.id)).length;
  const attemptAnswersById = new Map((attempt?.answers ?? []).map((answer) => [answer.questionId, answer]));
  const overallScore = attempt?.overallScorePercent ?? attempt?.scorePercent;

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:py-10">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-brand-700">{isComplete ? "Quiz results" : quiz.mode === "exam" ? "Examination simulation" : "Practice session"}</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{quiz.focusTopic ? `${quiz.focusTopic} · ${quiz.documentName}` : quiz.documentName}</h1>
            <p className="mt-2 text-sm text-ink-soft">
              {quiz.questionCount} questions · <span className="capitalize">{quiz.difficulty}</span> · {quiz.mode === "exam" ? `${Math.round((quiz.durationSeconds ?? 0) / 60)} minute timer` : "Untimed"}
            </p>
          </div>
          <Link to="/app/quizzes"><Button variant="secondary">Quiz history</Button></Link>
        </section>

        {error && <ErrorState message={error} />}

        {!isActive && !isComplete && (
          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-semibold">Ready to begin?</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-soft">
              {quiz.mode === "exam"
                ? `This timed exam lasts ${Math.round((quiz.durationSeconds ?? 0) / 60)} minutes. Your answers are saved as you work, and the exam submits automatically when time runs out.`
                : "Work through the questions at your own pace. Your answers are saved as you work and reviewed after submission."}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button loading={starting} onClick={() => void handleStart()}>
                {attempt?.startedAt ? "Resume attempt" : "Start quiz"}
              </Button>
              <Link to="/app/quizzes"><Button variant="secondary">Not now</Button></Link>
            </div>
          </Card>
        )}

        {isActive && currentQuestion && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
              <div className="text-sm text-ink-soft">
                Question {currentIndex + 1} of {quiz.questions.length} <span aria-hidden="true">·</span> {answeredCount} answered
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-ink-faint" role="status" aria-live="polite">
                  {isSaving ? "Saving…" : saveMessage ?? "Answers save automatically"}
                </span>
                {secondsLeft !== null && (
                  <span className={`rounded-lg px-3 py-1.5 font-mono text-sm font-semibold ${
                    secondsLeft <= 60 ? "bg-red-50 text-red-700" : "bg-slate-100 text-ink"
                  }`} role="timer" aria-label="Time remaining">
                    {formatTime(secondsLeft)}
                  </span>
                )}
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_220px]">
              <Card className="p-5 sm:p-7">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                  {currentQuestion.topic} <span aria-hidden="true">·</span> {currentQuestion.type === "mcq" ? "Multiple choice" : "Theory"}
                </p>
                <h2 className="mt-3 text-lg font-semibold leading-7 text-ink">{currentQuestion.prompt}</h2>
                {currentQuestion.type === "mcq" ? (
                  <div className="mt-5 space-y-3">
                    {(currentQuestion.options ?? []).map((option, optionIndex) => {
                      const selected = answerById.get(currentQuestion.id)?.selectedIndex === optionIndex;
                      return (
                        <label key={`${currentQuestion.id}-${optionIndex}`} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors ${
                          selected ? "border-brand-400 bg-brand-50" : "border-line bg-white hover:bg-slate-50"
                        }`}>
                          <input
                            type="radio"
                            name={`answer-${currentQuestion.id}`}
                            className="mt-0.5 accent-brand-600"
                            checked={selected}
                            onChange={() => updateAnswer(currentQuestion, optionIndex)}
                          />
                          <span><span className="mr-2 font-semibold">{String.fromCharCode(65 + optionIndex)}.</span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-5 space-y-2">
                    <label htmlFor={`answer-${currentQuestion.id}`} className="text-sm font-medium text-ink">Your answer</label>
                    <textarea
                      id={`answer-${currentQuestion.id}`}
                      value={answerById.get(currentQuestion.id)?.text ?? ""}
                      onChange={(event) => updateAnswer(currentQuestion, event.target.value)}
                      maxLength={5000}
                      rows={8}
                      className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm leading-6 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
                      placeholder="Write your response…"
                    />
                  </div>
                )}

                <div className="mt-7 flex flex-wrap justify-between gap-3 border-t border-line pt-4">
                  <Button variant="secondary" disabled={currentIndex === 0} onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}>Previous</Button>
                  {currentIndex < quiz.questions.length - 1 ? (
                    <Button onClick={() => setCurrentIndex((index) => Math.min(quiz.questions.length - 1, index + 1))}>Next question</Button>
                  ) : (
                    <Button loading={submitting} onClick={() => setConfirmingSubmit(true)}>Submit quiz</Button>
                  )}
                </div>
              </Card>

              <Card className="h-fit p-4">
                <h2 className="text-sm font-semibold">Question navigator</h2>
                <div className="mt-3 grid grid-cols-5 gap-2 lg:grid-cols-4">
                  {quiz.questions.map((question, index) => {
                    const answered = answerById.has(question.id);
                    return (
                      <button
                        key={question.id}
                        type="button"
                        onClick={() => setCurrentIndex(index)}
                        aria-label={`Question ${index + 1}${answered ? ", answered" : ", unanswered"}`}
                        aria-current={index === currentIndex ? "step" : undefined}
                        className={`grid h-10 w-10 place-items-center rounded-lg border text-sm font-medium ${
                          index === currentIndex ? "border-brand-600 bg-brand-600 text-white" :
                            answered ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-line bg-white text-ink-soft"
                        }`}
                      >
                        {index + 1}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs leading-5 text-ink-faint">Answered questions are marked green. You can move between questions before submitting.</p>
                <Button className="mt-4 w-full" variant="secondary" loading={submitting} onClick={() => setConfirmingSubmit(true)}>Submit quiz</Button>
              </Card>
            </div>
          </>
        )}

        {isComplete && attempt && (
          <section className="space-y-5">
            <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
              <div>
                <p className="text-sm text-ink-soft">{attempt.timedOut ? "Time expired — your saved answers were submitted." : "Attempt submitted"}</p>
                <p className="mt-1 text-3xl font-semibold tracking-tight">
                  {overallScore === null || overallScore === undefined ? "Self-review needed" : `${Math.round(overallScore)}%`}
                </p>
                <p className="mt-1 text-sm text-ink-soft">
                  {attempt.mcqTotal > 0 ? `Objective: ${attempt.mcqCorrect}/${attempt.mcqTotal} correct` : "No objective questions"}
                  {attempt.theoryTotal > 0 ? ` · Theory rubric: ${attempt.theoryAwarded === null ? "not reviewed" : `${attempt.theoryAwarded}/${attempt.theoryTotal}`}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" loading={starting} onClick={() => void handleRetake()}>Retake quiz</Button>
                <Link to="/app/analytics"><Button>View performance</Button></Link>
              </div>
            </Card>

            {quiz.questions.map((question, index) => {
              const answer = attemptAnswersById.get(question.id);
              if (question.type === "mcq") {
                const isCorrect = answer?.selectedIndex === question.correctIndex;
                return (
                  <Card key={question.id} className="p-5 sm:p-6">
                    <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Question {index + 1} · {question.topic}</p>
                    <h2 className="mt-2 font-semibold leading-6">{question.prompt}</h2>
                    <div className="mt-4 space-y-2">
                      {(question.options ?? []).map((option, optionIndex) => (
                        <div key={`${question.id}-${optionIndex}`} className={`rounded-lg border px-3 py-2.5 text-sm ${
                          optionIndex === question.correctIndex ? "border-emerald-200 bg-emerald-50 text-emerald-900" :
                            optionIndex === answer?.selectedIndex ? "border-red-200 bg-red-50 text-red-900" : "border-line text-ink-soft"
                        }`}>
                          <span className="mr-2 font-medium">{String.fromCharCode(65 + optionIndex)}.</span>{option}
                          {optionIndex === question.correctIndex && <span className="ml-2 text-xs font-medium">Correct answer</span>}
                          {optionIndex === answer?.selectedIndex && !isCorrect && <span className="ml-2 text-xs font-medium">Your answer</span>}
                        </div>
                      ))}
                    </div>
                    <p className={`mt-3 text-sm font-medium ${isCorrect ? "text-emerald-700" : "text-red-700"}`}>
                      {isCorrect ? "Correct" : answer ? "Incorrect" : "Not answered"}
                    </p>
                    {question.explanation && <p className="mt-2 text-sm leading-6 text-ink-soft">{question.explanation}</p>}
                  </Card>
                );
              }

              const checks = reviews[question.id] ?? (question.markingGuide ?? []).map(() => false);
              return (
                <Card key={question.id} className="p-5 sm:p-6">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Question {index + 1} · {question.topic}</p>
                  <h2 className="mt-2 font-semibold leading-6">{question.prompt}</h2>
                  <div className="mt-4 rounded-lg bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Your response</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink-soft">{answer?.text || "No response submitted."}</p>
                  </div>
                  {question.suggestedAnswer && (
                    <div className="mt-4 rounded-lg border border-brand-100 bg-brand-50/50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-brand-800">Suggested answer</p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink-soft">{question.suggestedAnswer}</p>
                    </div>
                  )}
                  <div className="mt-5 space-y-2">
                    <h3 className="text-sm font-semibold">Self-review marking points</h3>
                    {(question.markingGuide ?? []).map((point, pointIndex) => (
                      <label key={`${question.id}-${pointIndex}`} className="flex items-start gap-2.5 rounded-lg border border-line px-3 py-2.5 text-sm text-ink-soft">
                        <input
                          type="checkbox"
                          className="mt-0.5 accent-brand-600"
                          checked={checks[pointIndex] ?? false}
                          onChange={(event) => setReviews((current) => ({
                            ...current,
                            [question.id]: (question.markingGuide ?? []).map((_, index) =>
                              index === pointIndex ? event.target.checked : (current[question.id]?.[index] ?? false),
                            ),
                          }))}
                        />
                        {point}
                      </label>
                    ))}
                  </div>
                </Card>
              );
            })}

            {quiz.questions.some((question) => question.type === "theory") && (
              <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-ink-soft">Mark the points your response covered, then save your self-review to update your score and revision insights.</p>
                <Button loading={savingReview} onClick={() => void handleSaveTheoryReview()}>Save theory self-review</Button>
              </Card>
            )}
          </section>
        )}
      </main>
      <ConfirmationDialog
        open={confirmingSubmit}
        title="Submit quiz?"
        description="Submit your answers now? You won’t be able to change them afterward."
        confirmLabel="Submit quiz"
        pending={submitting}
        onConfirm={() => {
          setConfirmingSubmit(false);
          void finishAttempt();
        }}
        onCancel={() => setConfirmingSubmit(false)}
      />
    </div>
  );
}
