import type {
  GradedQuestionDetail,
  StudentAnswerValue,
} from "@/lib/schemas/contracts";

export type QuestionType =
  | "single_choice"
  | "multi_choice"
  | "true_false"
  | "fill_blank"
  | "ordering"
  | "matching";

export interface GradableQuestion {
  id: string;
  type: QuestionType;
  points: number;
  knowledge_tags: string[];
  options_json: Record<string, unknown> | unknown[];
  correct_answer_json: Record<string, unknown>;
}

/**
 * Chuẩn hóa chuỗi cho câu điền từ (`fill_blank`):
 * - Chuyển khoảng trắng tiếng Nhật (\u3000) thành khoảng trắng thường.
 * - Chuyển ký tự Fullwidth ASCII (\uFF01..\uFF5E) sang Halfwidth.
 * - Trim + gộp khoảng trắng thừa + lowercase (trừ khi `caseSensitive = true`).
 */
export function normalizeAnswerText(
  raw: string,
  caseSensitive = false
): string {
  if (!raw) return "";
  let out = "";
  const src = raw.replace(/\u3000/g, " ");
  for (let i = 0; i < src.length; i += 1) {
    const code = src.charCodeAt(i);
    if (code >= 0xff01 && code <= 0xff5e) {
      out += String.fromCharCode(code - 0xfee0);
    } else {
      out += src[i];
    }
  }
  out = out.trim().replace(/\s+/g, " ");
  return caseSensitive ? out : out.toLowerCase();
}

export function gradeQuestion(
  question: GradableQuestion,
  studentAnswer: StudentAnswerValue | null | undefined
): { isCorrect: boolean; pointsEarned: number } {
  if (studentAnswer === null || studentAnswer === undefined) {
    return { isCorrect: false, pointsEarned: 0 };
  }

  let isCorrect = false;
  const correct = question.correct_answer_json;

  switch (question.type) {
    case "single_choice": {
      isCorrect =
        typeof studentAnswer === "string" &&
        studentAnswer === String(correct.option_id ?? "");
      break;
    }

    case "multi_choice": {
      if (!Array.isArray(studentAnswer) || !Array.isArray(correct.option_ids)) {
        isCorrect = false;
        break;
      }
      const studentSet = [...new Set(studentAnswer.map(String))].sort();
      const correctSet = [...new Set(correct.option_ids.map(String))].sort();
      isCorrect =
        correctSet.length > 0 &&
        studentSet.length === correctSet.length &&
        studentSet.every((val, idx) => val === correctSet[idx]);
      break;
    }

    case "true_false": {
      const expected = Boolean(correct.value);
      if (typeof studentAnswer === "boolean") {
        isCorrect = studentAnswer === expected;
      } else if (typeof studentAnswer === "string") {
        const lower = studentAnswer.trim().toLowerCase();
        if (lower === "true" || lower === "false") {
          isCorrect = (lower === "true") === expected;
        }
      }
      break;
    }

    case "fill_blank": {
      if (
        typeof studentAnswer !== "string" ||
        !Array.isArray(correct.accepted_answers)
      ) {
        isCorrect = false;
        break;
      }
      const opts =
        question.options_json && !Array.isArray(question.options_json)
          ? question.options_json
          : {};
      const caseSensitive = Boolean(opts.case_sensitive);
      const studentNorm = normalizeAnswerText(studentAnswer, caseSensitive);
      isCorrect =
        studentNorm.length > 0 &&
        correct.accepted_answers.some(
          (acc) =>
            studentNorm === normalizeAnswerText(String(acc), caseSensitive)
        );
      break;
    }

    case "ordering": {
      if (!Array.isArray(studentAnswer) || !Array.isArray(correct.ordered_ids)) {
        isCorrect = false;
        break;
      }
      const expected = correct.ordered_ids.map(String);
      isCorrect =
        expected.length > 0 &&
        studentAnswer.length === expected.length &&
        studentAnswer.every((val, idx) => String(val) === expected[idx]);
      break;
    }

    case "matching": {
      if (
        typeof studentAnswer !== "object" ||
        Array.isArray(studentAnswer) ||
        typeof correct.pairs !== "object" ||
        correct.pairs === null ||
        Array.isArray(correct.pairs)
      ) {
        isCorrect = false;
        break;
      }
      const expectedPairs = correct.pairs as Record<string, unknown>;
      const expectedKeys = Object.keys(expectedPairs);
      const studentKeys = Object.keys(studentAnswer);
      isCorrect =
        expectedKeys.length > 0 &&
        expectedKeys.length === studentKeys.length &&
        expectedKeys.every(
          (key) =>
            Object.prototype.hasOwnProperty.call(studentAnswer, key) &&
            String(studentAnswer[key]) === String(expectedPairs[key])
        );
      break;
    }

    default:
      isCorrect = false;
  }

  return {
    isCorrect,
    pointsEarned: isCorrect ? question.points : 0,
  };
}

export function gradeQuiz(
  questions: GradableQuestion[],
  answersMap: Record<string, StudentAnswerValue | undefined>,
  targetMaxScore = 10
): {
  score: number;
  maxScore: number;
  rawEarned: number;
  rawMax: number;
  details: GradedQuestionDetail[];
} {
  let rawEarned = 0;
  let rawMax = 0;

  const details: GradedQuestionDetail[] = questions.map((q) => {
    const ans = answersMap[q.id] ?? null;
    const { isCorrect, pointsEarned } = gradeQuestion(q, ans);
    rawEarned += pointsEarned;
    rawMax += q.points;
    return {
      question_id: q.id,
      is_correct: isCorrect,
      points_earned: pointsEarned,
      max_points: q.points,
      student_answer: ans,
      knowledge_tags: q.knowledge_tags,
    };
  });

  const score =
    rawMax > 0 ? Math.round((rawEarned / rawMax) * targetMaxScore * 100) / 100 : 0;

  return {
    score,
    maxScore: targetMaxScore,
    rawEarned,
    rawMax,
    details,
  };
}
