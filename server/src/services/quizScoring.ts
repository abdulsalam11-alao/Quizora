export interface ScoringQuestion {
  id: string;
  type: "mcq" | "theory";
  correctIndex?: number | null;
  markingGuide?: string[];
}

export interface ScoringAnswer {
  questionId: string;
  selectedIndex?: number | null;
  rubricScores?: boolean[];
}

export function scoreAttempt(questions: ScoringQuestion[], answers: ScoringAnswer[]) {
  const answersByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
  const objectiveQuestions = questions.filter((question) => question.type === "mcq");
  const mcqCorrect = objectiveQuestions.reduce((total, question) => {
    const answer = answersByQuestion.get(question.id);
    return total + Number(answer?.selectedIndex === question.correctIndex);
  }, 0);
  const theoryTotal = questions
    .filter((question) => question.type === "theory")
    .reduce((total, question) => total + (question.markingGuide?.length ?? 0), 0);

  return {
    mcqTotal: objectiveQuestions.length,
    mcqCorrect,
    scorePercent: objectiveQuestions.length ? (mcqCorrect / objectiveQuestions.length) * 100 : null,
    theoryTotal,
  };
}

export function scoreTheoryReview(
  questions: ScoringQuestion[],
  reviewedAnswers: ScoringAnswer[],
  mcqCorrect: number,
  mcqTotal: number,
) {
  const reviewsByQuestion = new Map(reviewedAnswers.map((answer) => [answer.questionId, answer]));
  const theoryQuestions = questions.filter((question) => question.type === "theory");
  const theoryTotal = theoryQuestions.reduce(
    (total, question) => total + (question.markingGuide?.length ?? 0),
    0,
  );
  const theoryAwarded = theoryQuestions.reduce((total, question) => {
    const review = reviewsByQuestion.get(question.id);
    return total + (review?.rubricScores ?? []).filter(Boolean).length;
  }, 0);
  const overallTotal = mcqTotal + theoryTotal;

  return {
    theoryTotal,
    theoryAwarded,
    theoryScorePercent: theoryTotal ? (theoryAwarded / theoryTotal) * 100 : null,
    overallScorePercent: overallTotal
      ? ((mcqCorrect + theoryAwarded) / overallTotal) * 100
      : null,
  };
}
