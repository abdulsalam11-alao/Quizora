export interface AnalyticsQuestion {
  id: string;
  type: "mcq" | "theory";
  topic?: string | null;
  correctIndex?: number | null;
  markingGuide?: string[] | null;
}

export interface AnalyticsQuiz {
  id: string;
  documentId?: string | null;
  documentName: string;
  questions: AnalyticsQuestion[];
}

export interface AnalyticsAttempt {
  id: string;
  quizId: string;
  submittedAt: Date | string;
  answers: Array<{
    questionId: string;
    selectedIndex?: number | null;
    markingGuideChecks?: boolean[] | null;
  }>;
}

interface TopicAccumulator {
  topic: string;
  total: number;
  correct: number;
  quizId: string;
  documentId?: string | null;
  documentName: string;
  latestMissAt: number;
}

export function identifyWeakTopics(
  quizzes: AnalyticsQuiz[],
  attempts: AnalyticsAttempt[],
  availableDocumentIds: Set<string>,
) {
  const quizById = new Map(quizzes.map((quiz) => [quiz.id, quiz]));
  const metrics = new Map<string, TopicAccumulator>();
  const sortedAttempts = [...attempts].sort(
    (left, right) => new Date(right.submittedAt).getTime() - new Date(left.submittedAt).getTime(),
  );

  for (const attempt of sortedAttempts) {
    const quiz = quizById.get(attempt.quizId);
    if (!quiz) continue;
    const answerById = new Map(attempt.answers.map((answer) => [answer.questionId, answer]));

    for (const question of quiz.questions) {
      const answer = answerById.get(question.id);
      const topic = question.topic?.trim() || "General";
      const key = topic.toLocaleLowerCase();
      const documentId = quiz.documentId && availableDocumentIds.has(quiz.documentId)
        ? quiz.documentId
        : null;
      const accumulator = metrics.get(key) ?? {
        topic,
        total: 0,
        correct: 0,
        quizId: quiz.id,
        documentId,
        documentName: quiz.documentName,
        latestMissAt: 0,
      };

      if (question.type === "mcq") {
        accumulator.total += 1;
        const isCorrect = answer?.selectedIndex === question.correctIndex;
        if (isCorrect) accumulator.correct += 1;
        else if (accumulator.latestMissAt === 0) {
          accumulator.quizId = quiz.id;
          accumulator.documentId = documentId;
          accumulator.documentName = quiz.documentName;
          accumulator.latestMissAt = new Date(attempt.submittedAt).getTime();
        }
      } else if (answer?.markingGuideChecks && answer.markingGuideChecks.length > 0) {
        accumulator.total += answer.markingGuideChecks.length;
        accumulator.correct += answer.markingGuideChecks.filter(Boolean).length;
        if (answer.markingGuideChecks.some((check) => !check) && accumulator.latestMissAt === 0) {
          accumulator.quizId = quiz.id;
          accumulator.documentId = documentId;
          accumulator.documentName = quiz.documentName;
          accumulator.latestMissAt = new Date(attempt.submittedAt).getTime();
        }
      }

      metrics.set(key, accumulator);
    }
  }

  return [...metrics.values()]
    .filter((metric) => metric.total > 0 && metric.correct / metric.total < 0.7)
    .map((metric) => ({
      topic: metric.topic,
      accuracy: Math.round((metric.correct / metric.total) * 100),
      questionsReviewed: metric.total,
      quizId: metric.quizId,
      documentId: metric.documentId,
      documentName: metric.documentName,
    }))
    .sort((left, right) => left.accuracy - right.accuracy || right.questionsReviewed - left.questionsReviewed)
    .slice(0, 8);
}
