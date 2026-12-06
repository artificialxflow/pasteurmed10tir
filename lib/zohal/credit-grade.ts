/**
 * گرید اعتباری بانکی از گزارش زحل.
 * در سند زحل، رتبه/باند ریسک داخل `result.score.risk` است (مثلاً C2)
 * و توضیح فارسی آن در `result.score.description` (مثلاً «ریسک متوسط»).
 */

export type CreditScoreInfo = {
  score: number | null;
  /** باند ریسک بانک، مثلاً A1 یا C2 */
  grade: string | null;
  description: string | null;
};

const EMPTY_SCORE: CreditScoreInfo = { score: null, grade: null, description: null };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function text(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s ? s : null;
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value.replace(/,/g, ''));
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function readScoreObject(node: Record<string, unknown>): CreditScoreInfo | null {
  const nested = asRecord(node.score);
  const source = nested || node;
  const score = numberOrNull(nested ? nested.score : node.score);
  const grade = text(
    source.risk ?? source.grade ?? source.rank ?? source.credit_grade ?? source.risk_level,
  );
  const description = text(source.description ?? source.risk_description);
  if (score == null && !grade && !description) return null;
  if (!nested && score == null && !grade) return null;
  return { score, grade, description };
}

function fromNode(node: Record<string, unknown> | null): CreditScoreInfo | null {
  if (!node) return null;
  const result = asRecord(node.result);
  const direct = readScoreObject(result || node);
  if (direct && (direct.score != null || direct.grade)) return direct;
  return null;
}

/** پاسخ خام استعلام اعتبار را تا شیء score باز می‌کند. */
export function extractCreditScoreInfo(creditData: unknown): CreditScoreInfo {
  const root = asRecord(creditData);
  if (!root) return EMPTY_SCORE;

  const body = asRecord(root.response_body);
  const raw = asRecord(root.raw);
  const rawBody = asRecord(raw?.response_body);

  const candidates = [
    fromNode(asRecord(body?.data)),
    fromNode(body),
    fromNode(asRecord(root.data)),
    fromNode(asRecord(rawBody?.data)),
    fromNode(rawBody),
    fromNode(raw),
    fromNode(root),
  ];

  for (const hit of candidates) {
    if (hit && (hit.score != null || hit.grade)) return hit;
  }
  return EMPTY_SCORE;
}

/** یک خط برای جدول و پیام ادمین. */
export function formatCreditGradeLine(info: CreditScoreInfo): string | null {
  if (info.score == null && !info.grade && !info.description) return null;
  const bits: string[] = [];
  if (info.grade) bits.push(`گرید ${info.grade}`);
  if (info.description && info.description !== info.grade) bits.push(info.description);
  if (info.score != null) bits.push(`امتیاز ${info.score.toLocaleString('fa-IR')}`);
  return `سطح اعتباری: ${bits.join(' — ')}`;
}

export function creditGradeTone(
  grade?: string | null,
): 'success' | 'info' | 'warn' | 'danger' | 'neutral' {
  const letter = (grade || '').trim().charAt(0).toUpperCase();
  if (letter === 'A') return 'success';
  if (letter === 'B') return 'info';
  if (letter === 'C') return 'warn';
  if (letter === 'D' || letter === 'E') return 'danger';
  return 'neutral';
}
