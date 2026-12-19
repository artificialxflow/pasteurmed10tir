import { jsonError, parseJson } from '@/lib/auth/api-utils';
import { verifyInternalApiSecret } from '@/lib/clinic/internal-auth';
import { clinicLoanRefund } from '@/lib/clinic/loan-clinic-ledger';
import { NextResponse } from 'next/server';

type Body = {
  planId?: string;
  amountRial?: number;
  idempotencyKey?: string;
  note?: string | null;
};

export async function POST(request: Request) {
  const denied = verifyInternalApiSecret(request);
  if (denied) return denied;

  const body = await parseJson<Body>(request);
  if (!body) return jsonError('بدنهٔ درخواست نامعتبر است.');

  const result = await clinicLoanRefund({
    planId: body.planId ?? '',
    amountRial: Number(body.amountRial),
    idempotencyKey: body.idempotencyKey ?? '',
    note: body.note,
  });

  if ('error' in result && result.error) {
    const status =
      result.error.includes('یافت نشد') || result.error.includes('بیشتر')
        ? 409
        : 400;
    return jsonError(result.error, status);
  }

  return NextResponse.json(result);
}