import { jsonError, parseJson } from '@/lib/auth/api-utils';
import { generateCommerceId, mapMembershipApplication } from '@/lib/commerce/mappers';
import { LOAN_DOC_REQUIRED_KINDS } from '@/lib/loan-documents/constants';
import { mapLoanDocumentPublic } from '@/lib/loan-documents/storage';
import {
  getGrossLoanCap,
  getMaxLoanMonths,
  isAllowedLoanRequestTerm,
  membershipTierLabel,
  parseMembershipTier,
} from '@/lib/membership';
import { isTierAllowedForLoan } from '@/lib/membership/loan-tier-rules';
import { requirePaidMembershipForLoan } from '@/lib/membership/membership-loan-gate';
import { loadMembershipPlansFromDb } from '@/lib/membership/server-plans';
import { normalizePhoneDigits } from '@/lib/operations/phone';
import { requirePatient } from '@/lib/operations/require-patient';
import { prisma } from '@/lib/prisma';
import { isValidNationalId, normalizeNationalId } from '@/lib/validation/national-id';
import type { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const auth = await requirePatient();
  if (auth.error) return auth.error;

  const body = await parseJson<Record<string, unknown>>(request);
  if (!body) return jsonError('درخواست نامعتبر است.');

  const phone = normalizePhoneDigits(auth.session.phone || '');
  if (!phone) return jsonError('شماره موبایل یافت نشد.', 401);

  const loanAmount = Number(body.loanAmount || 0);
  if (!loanAmount || loanAmount < 1) {
    return jsonError('مبلغ وام معتبر نیست.');
  }

  const plans = await loadMembershipPlansFromDb();
  const tier = parseMembershipTier(body.tier ?? body.loanTier);
  const grossCap = getGrossLoanCap(tier, plans);
  if (grossCap > 0 && loanAmount > grossCap) {
    return jsonError(
      `مبلغ وام از سقف طرح ${membershipTierLabel(tier)} (${grossCap.toLocaleString('fa-IR')} تومان) بیشتر است.`,
      400,
    );
  }
  const loanMonths = Number(body.loanMonths ?? body.months);

  const membershipGate = await requirePaidMembershipForLoan(phone, tier);
  if (!membershipGate.ok) {
    return jsonError(membershipGate.message, 400);
  }

  if (!isTierAllowedForLoan(tier, loanAmount, loanMonths, plans)) {
    return jsonError(
      'برای این مبلغ یا مدت وام فقط طرح VIP مجاز است. طرح وام را به VIP تغییر دهید.',
      400,
    );
  }

  if (!isAllowedLoanRequestTerm(loanMonths, tier, plans)) {
    const max = getMaxLoanMonths(tier, plans);
    return jsonError(`مدت بازپرداخت معتبر نیست (حداکثر ${max.toLocaleString('fa-IR')} ماه برای طرح ${tier === 'vip' ? 'VIP' : 'عادی'}).`);
  }

  const nationalId = normalizeNationalId(String(body.nationalId || ''));
  if (!nationalId || !isValidNationalId(nationalId)) {
    return jsonError('برای درخواست وام، کد ملی ۱۰ رقمی معتبر الزامی است.');
  }

  const documentIds = Array.isArray(body.documentIds)
    ? body.documentIds.map((id) => String(id))
    : [];
  const docs = await prisma.loanDocument.findMany({
    where: {
      id: { in: documentIds },
      phone,
      deletedAt: null,
      applicationId: null,
    },
  });
  const kinds = new Set(docs.map((d) => d.kind));
  const missing = LOAN_DOC_REQUIRED_KINDS.filter((k) => !kinds.has(k));
  if (missing.length) {
    return jsonError('مدارک الزامی (شناسنامه، کارت ملی، فیش حقوقی) را آپلود کنید.');
  }

  const extra = { ...body };
  delete extra.documentIds;

  const row = await prisma.membershipApplication.create({
    data: {
      id: generateCommerceId(),
      patientName: body.patientName ? String(body.patientName) : null,
      phone,
      nationalId,
      loanAmount,
      tier,
      tierLabel: membershipTierLabel(tier),
      source: 'loan-request',
      planTitle: body.planTitle ? String(body.planTitle) : 'درخواست وام درمانی',
      status: 'pending',
      date: body.date ? String(body.date) : new Date().toLocaleDateString('fa-IR'),
      extra: JSON.parse(JSON.stringify(extra)) as Prisma.InputJsonValue,
    },
  });

  await prisma.loanDocument.updateMany({
    where: { id: { in: docs.map((d) => d.id) } },
    data: { applicationId: row.id },
  });

  const attached = await prisma.loanDocument.findMany({
    where: { applicationId: row.id, deletedAt: null },
  });

  return NextResponse.json(
    {
      application: mapMembershipApplication(row),
      documents: attached.map(mapLoanDocumentPublic),
    },
    { status: 201 },
  );
}
