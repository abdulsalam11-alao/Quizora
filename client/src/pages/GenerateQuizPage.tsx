import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import AppHeader from "@/components/layout/AppHeader";
import { listDocuments, UploadedDocument } from "@/services/documents";
import { Difficulty, generateQuiz, QuestionCount, QuestionType } from "@/services/quizzes";

const selectClassName = "h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100";

export default function GenerateQuizPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState(searchParams.get("documentId") ?? "");
  const [focusTopic, setFocusTopic] = useState(searchParams.get("topic") ?? "");
  const [questionType, setQuestionType] = useState<QuestionType>("mixed");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [questionCount, setQuestionCount] = useState<QuestionCount>(10);
  const [mode, setMode] = useState<"practice" | "exam">("practice");
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listDocuments()
      .then(({ documents: results }) => {
        if (!active) return;
        const processed = results.filter((document) => document.status === "processed");
        setDocuments(processed);
        const requestedId = searchParams.get("documentId");
        const selected = processed.find((document) => document.id === requestedId)
          ?? processed.find((document) => document.id === selectedDocumentId)
          ?? processed[0];
        setSelectedDocumentId(selected?.id ?? "");
        const requestedTopic = searchParams.get("topic");
        const topics = selected?.topicOutline.flatMap((item) => [item.title, ...item.subtopics]) ?? [];
        setFocusTopic(topics.find((topic) => topic.toLocaleLowerCase() === requestedTopic?.toLocaleLowerCase()) ?? "");
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : "We couldn’t load your documents.");
      })
      .finally(() => {
        if (active) setLoadingDocuments(false);
      });
    return () => {
      active = false;
    };
  }, [searchParams]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDocumentId) return;
    setLoadingQuiz(true);
    setGenerationError(null);
    try {
      const result = await generateQuiz({
        documentId: selectedDocumentId,
        questionType,
        difficulty,
        questionCount,
        mode,
        focusTopic: focusTopic || undefined,
      });
      navigate(`/app/quizzes/${result.quiz.id}`);
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "We couldn’t generate your questions.");
    } finally {
      setLoadingQuiz(false);
    }
  }

  const chosenDocument = documents.find((document) => document.id === selectedDocumentId);
  const documentTopics = chosenDocument?.topicOutline.flatMap((item) => [item.title, ...item.subtopics]) ?? [];

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader />
      <main className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:py-11">
        <section>
          <p className="text-sm font-medium text-brand-700">AI question generator</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Create a practice quiz</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-soft sm:text-base">
            Questions are generated from your selected PDF and include answer guidance for review.
          </p>
        </section>

        {loadingDocuments ? (
          <div className="space-y-3" aria-label="Loading documents">
            <Skeleton className="h-52" />
          </div>
        ) : loadError ? (
          <ErrorState message={loadError} />
        ) : documents.length === 0 ? (
          <EmptyState
            title="No processed documents yet"
            description="Upload a text-based PDF before generating practice questions."
            action={<Link to="/app/documents"><Button variant="secondary">Go to my documents</Button></Link>}
          />
        ) : (
          <>
            <Card className="p-5 sm:p-7">
              <form className="space-y-5" onSubmit={(event) => void handleSubmit(event)}>
                <div className="space-y-1.5">
                  <label htmlFor="source-document" className="text-sm font-medium text-ink">Study document</label>
                  <select
                    id="source-document"
                    className={selectClassName}
                    value={selectedDocumentId}
                    onChange={(event) => {
                      setSelectedDocumentId(event.target.value);
                      setFocusTopic("");
                    }}
                  >
                    {documents.map((document) => (
                      <option key={document.id} value={document.id}>{document.originalName}</option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label htmlFor="question-type" className="text-sm font-medium text-ink">Question format</label>
                    <select id="question-type" className={selectClassName} value={questionType} onChange={(event) => setQuestionType(event.target.value as QuestionType)}>
                      <option value="mcq">Objective (MCQ)</option>
                      <option value="theory">Theory</option>
                      <option value="mixed">Mixed</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="difficulty" className="text-sm font-medium text-ink">Difficulty</label>
                    <select id="difficulty" className={selectClassName} value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}>
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="question-count" className="text-sm font-medium text-ink">Number of questions</label>
                    <select id="question-count" className={selectClassName} value={questionCount} onChange={(event) => setQuestionCount(Number(event.target.value) as QuestionCount)}>
                      {[5, 10, 15, 20].map((count) => <option key={count} value={count}>{count} questions</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="quiz-mode" className="text-sm font-medium text-ink">Session mode</label>
                    <select id="quiz-mode" className={selectClassName} value={mode} onChange={(event) => setMode(event.target.value as "practice" | "exam")}>
                      <option value="practice">Practice (untimed)</option>
                      <option value="exam">Exam simulation (2 minutes per question)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="focus-topic" className="text-sm font-medium text-ink">Revision focus</label>
                    <select
                      id="focus-topic"
                      className={selectClassName}
                      value={focusTopic}
                      disabled={documentTopics.length === 0}
                      onChange={(event) => setFocusTopic(event.target.value)}
                    >
                      <option value="">All detected topics</option>
                      {documentTopics.map((topic, index) => <option key={`${topic}-${index}`} value={topic}>{topic}</option>)}
                    </select>
                  </div>
                </div>

                {chosenDocument && (
                  <p className="text-xs text-ink-faint">
                    Using {chosenDocument.pageCount} {chosenDocument.pageCount === 1 ? "page" : "pages"} of extracted text
                    {chosenDocument.topicOutline.length > 0 ? ` across ${chosenDocument.topicOutline.length} detected topics` : ""}.
                  </p>
                )}
                {generationError && <ErrorState message={generationError} />}
                <p className="text-xs leading-5 text-ink-faint">
                  {mode === "exam" ? `The exam timer will be ${Math.round(questionCount * 2)} minutes. ` : ""}
                  Theory responses are self-reviewed against the generated marking guide after submission.
                </p>
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <Link to="/app/documents"><Button type="button" variant="secondary">Manage documents</Button></Link>
                  <Button type="submit" loading={loadingQuiz} disabled={!selectedDocumentId}>
                    {loadingQuiz ? "Generating questions…" : "Generate questions"}
                  </Button>
                </div>
              </form>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
