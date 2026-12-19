import { jsonError } from '@/lib/auth/api-utils';
import { verifyInternalApiSecret } from '@/lib/clinic/internal-auth';
import { lookupClinicPatient } from '@/lib/clinic/patient-lookup';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const denied = verifyInternalApiSecret(request);
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const result = await lookupClinicPatient({
    userId: searchParams.get('userId'),
    mobile: searchParams.get('mobile'),
    nationalCode: searchParams.get('nationalCode'),
  });

  if ('error' in result && result.error) {
    const status = result.error.includes('یافت نشد') ? 404 : 400;
    return jsonError(result.error, status);
  }

  return NextResponse.json(result);
}