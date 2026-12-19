import { timingSafeEqual } from 'crypto';
import { jsonError } from '@/lib/auth/api-utils';

function readInternalSecret(): string | null {
  const value = process.env.INTERNAL_API_SECRET?.trim();
  return value || null;
}

export function verifyInternalApiSecret(request: Request): Response | null {
  const expected = readInternalSecret();
  if (!expected) {
    return jsonError('INTERNAL_API_SECRET تنظیم نشده است.', 503);
  }

  const provided = request.headers.get('x-internal-secret')?.trim() ?? '';
  if (!provided) {
    return jsonError('غیرمجاز', 401);
  }

  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return jsonError('غیرمجاز', 401);
  }

  return null;
}