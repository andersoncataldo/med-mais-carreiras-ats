export const UF_OPTIONS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS",
  "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
  "SP", "SE", "TO",
] as const;

/**
 * Evita vulnerabilidade de Open Redirect validando que o destino é um caminho
 * relativo interno seguro (começa com "/" e não com "//").
 */
export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback: string
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

/**
 * Calcula aderência automática (%) e status eliminatório (knockout)
 * comparando as respostas do candidato com as perguntas da vaga.
 */
export function evaluateScreeningAnswers(
  questions: {
    question_text: string;
    is_knockout: boolean;
    expected_answer: string | null;
  }[],
  answers: Record<string, string>
): { screeningScore: number; knockoutPassed: boolean } {
  const scoredQuestions = questions.filter((q) => Boolean(q.expected_answer));
  if (scoredQuestions.length === 0) {
    return { screeningScore: 100, knockoutPassed: true };
  }

  let knockoutPassed = true;
  let matchedCount = 0;

  for (const q of scoredQuestions) {
    const ans = (answers[q.question_text] || "").trim().toLowerCase();
    const expected = (q.expected_answer || "").trim().toLowerCase();
    if (ans === expected) {
      matchedCount += 1;
    } else if (q.is_knockout) {
      knockoutPassed = false;
    }
  }

  const screeningScore = Math.round((matchedCount / scoredQuestions.length) * 100);
  return { screeningScore, knockoutPassed };
}
