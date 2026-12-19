import { prisma } from '@/lib/prisma';
import { generateCommerceId } from '@/lib/commerce/mappers';
import { buildScheduleCreateData, deriveItemStatus } from '@/lib/commerce/installment-service';
import { rialToToman } from '@/lib/clinic/rial-toman';
import type { InstallmentScheduleItem } from '@prisma/client';

const CLINIC_TRACK_PREFIX = 'clinic:';
const CLINIC_REFUND_TRACK_PREFIX = 'clinic:refund:';

function clinicDeductTrackId(idempotencyKey: string): string {
  return `${CLINIC_TRACK_PREFIX}${idempotencyKey.trim()}`;
}

function clinicRefundTrackId(idempotencyKey: string): string {
  return `${CLINIC_REFUND_TRACK_PREFIX}${idempotencyKey.trim()}`;
}

function remainingOnPlan(plan: { totalAmount: number; paidAmount: number }): number {
  return Math.max(0, plan.totalAmount - plan.paidAmount);
}

function applyDeductToSchedule(
  items: InstallmentScheduleItem[],
  amountToman: number,
): Array<{ id: string; paidAmount: number; status: ReturnType<typeof deriveItemStatus> }> {
  let left = amountToman;
  const updates: Array<{ id: string; paidAmount: number; status: ReturnType<typeof deriveItemStatus> }> =
    [];

  for (const item of items) {
    if (left <= 0) break;
    const dueOnItem = Math.max(0, item.amount - item.paidAmount);
    if (dueOnItem <= 0) continue;
    const add = Math.min(dueOnItem, left);
    left -= add;
    const paidAmount = item.paidAmount + add;
    updates.push({
      id: item.id,
      paidAmount,
      status: deriveItemStatus({ dueDate: item.dueDate, amount: item.amount, paidAmount }),
    });
  }

  if (left > 0) {
    throw new Error('مبلغ از مانده قابل مصرف طرح بیشتر است.');
  }

  return updates;
}

function applyRefundToSchedule(
  items: InstallmentScheduleItem[],
  amountToman: number,
): Array<{ id: string; paidAmount: number; status: ReturnType<typeof deriveItemStatus> }> {
  let left = amountToman;
  const updates: Array<{ id: string; paidAmount: number; status: ReturnType<typeof deriveItemStatus> }> =
    [];

  for (let i = items.length - 1; i >= 0 && left > 0; i -= 1) {
    const item = items[i];
    if (item.paidAmount <= 0) continue;
    const remove = Math.min(item.paidAmount, left);
    left -= remove;
    const paidAmount = item.paidAmount - remove;
    updates.push({
      id: item.id,
      paidAmount,
      status: deriveItemStatus({ dueDate: item.dueDate, amount: item.amount, paidAmount }),
    });
  }

  if (left > 0) {
    throw new Error('مبلغ برگشت از پرداخت‌شدهٔ طرح بیشتر است.');
  }

  return updates;
}

function mapIdempotentDeduct(payment: {
  id: string;
  planId: string;
  amount: number;
  trackId: string | null;
  paidAt: Date | null;
}) {
  return {
    ok: true as const,
    idempotent: true as const,
    paymentId: payment.id,
    planId: payment.planId,
    amountToman: payment.amount,
    amountRial: payment.amount * 10,
    trackId: payment.trackId,
    paidAt: payment.paidAt?.toISOString() ?? null,
  };
}

export async function clinicLoanDeduct(input: {
  planId: string;
  amountRial: number;
  idempotencyKey: string;
  note?: string | null;
}) {
  const idempotencyKey = input.idempotencyKey?.trim();
  if (!idempotencyKey) return { error: 'idempotencyKey الزامی است.' as const };
  if (!input.planId?.trim()) return { error: 'planId الزامی است.' as const };

  const amountToman = rialToToman(input.amountRial);
  if (amountToman <= 0) return { error: 'amountRial باید مثبت باشد.' as const };

  const trackId = clinicDeductTrackId(idempotencyKey);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.installmentPayment.findFirst({
        where: { trackId },
      });
      if (existing) {
        return mapIdempotentDeduct(existing);
      }

      let plan = await tx.installmentPlan.findFirst({
        where: {
          id: input.planId.trim(),
          source: 'loan',
          status: 'active',
          deletedAt: null,
        },
        include: { scheduleItems: { orderBy: { index: 'asc' } } },
      });

      if (!plan) return { error: 'طرح وام فعال یافت نشد.' as const };

      if (plan.scheduleItems.length === 0) {
        const seeds = buildScheduleCreateData({
          totalAmount: plan.totalAmount,
          installmentCount: plan.installmentCount,
          dueDates: plan.dueDates,
        });
        await tx.installmentScheduleItem.createMany({
          data: seeds.map((row) => ({ ...row, planId: plan!.id })),
        });
        plan = await tx.installmentPlan.findFirst({
          where: { id: plan.id },
          include: { scheduleItems: { orderBy: { index: 'asc' } } },
        });
      }

      if (!plan || plan.scheduleItems.length === 0) {
        return { error: 'برنامه اقساط طرح خالی است.' as const };
      }

      const remaining = remainingOnPlan(plan);
      if (amountToman > remaining) {
        return {
          error: `مانده کافی نیست (مانده: ${remaining.toLocaleString('fa-IR')} تومان).` as const,
        };
      }

      const itemUpdates = applyDeductToSchedule(plan.scheduleItems, amountToman);
      for (const update of itemUpdates) {
        await tx.installmentScheduleItem.update({
          where: { id: update.id },
          data: { paidAmount: update.paidAmount, status: update.status },
        });
      }

      const newPlanPaid = plan.paidAmount + amountToman;
      const refreshedItems = await tx.installmentScheduleItem.findMany({
        where: { planId: plan.id },
      });
      const allPaid = refreshedItems.every((s) => {
        const touched = itemUpdates.find((u) => u.id === s.id);
        const paid = touched ? touched.paidAmount : s.paidAmount;
        return paid >= s.amount;
      });

      await tx.installmentPlan.update({
        where: { id: plan.id },
        data: {
          paidAmount: newPlanPaid,
          status: allPaid ? 'completed' : 'active',
        },
      });

      const paymentId = generateCommerceId();
      const paidAt = new Date();
      const clinicNote = input.note?.trim()
        ? `[کلینیک] کسر اعتبار — ${input.note.trim()}`
        : '[کلینیک] کسر اعتبار';

      await tx.installmentPayment.create({
        data: {
          id: paymentId,
          planId: plan.id,
          amount: amountToman,
          method: 'manual',
          status: 'completed',
          trackId,
          note: clinicNote,
          paidAt,
        },
      });

      return {
        ok: true as const,
        idempotent: false as const,
        paymentId,
        planId: plan.id,
        amountToman,
        amountRial: amountToman * 10,
        trackId,
        remainingToman: remaining - amountToman,
        remainingRial: (remaining - amountToman) * 10,
        paidAt: paidAt.toISOString(),
      };
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'خطای ناشناخته';
    return { error: message };
  }
}

export async function clinicLoanRefund(input: {
  planId: string;
  amountRial: number;
  idempotencyKey: string;
  note?: string | null;
}) {
  const idempotencyKey = input.idempotencyKey?.trim();
  if (!idempotencyKey) return { error: 'idempotencyKey الزامی است.' as const };
  if (!input.planId?.trim()) return { error: 'planId الزامی است.' as const };

  const amountToman = rialToToman(input.amountRial);
  if (amountToman <= 0) return { error: 'amountRial باید مثبت باشد.' as const };

  const trackId = clinicRefundTrackId(idempotencyKey);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.installmentPayment.findFirst({
        where: { trackId },
      });
      if (existing) {
        return mapIdempotentDeduct(existing);
      }

      const plan = await tx.installmentPlan.findFirst({
        where: {
          id: input.planId.trim(),
          source: 'loan',
          status: 'active',
          deletedAt: null,
        },
        include: { scheduleItems: { orderBy: { index: 'asc' } } },
      });

      if (!plan) return { error: 'طرح وام فعال یافت نشد.' as const };
      if (plan.scheduleItems.length === 0) {
        return { error: 'برنامه اقساط طرح خالی است.' as const };
      }

      if (amountToman > plan.paidAmount) {
        return {
          error: `مبلغ برگشت از پرداخت‌شده بیشتر است (پرداخت‌شده: ${plan.paidAmount.toLocaleString('fa-IR')} تومان).` as const,
        };
      }

      const itemUpdates = applyRefundToSchedule(plan.scheduleItems, amountToman);
      for (const update of itemUpdates) {
        await tx.installmentScheduleItem.update({
          where: { id: update.id },
          data: { paidAmount: update.paidAmount, status: update.status },
        });
      }

      const newPlanPaid = plan.paidAmount - amountToman;

      await tx.installmentPlan.update({
        where: { id: plan.id },
        data: {
          paidAmount: newPlanPaid,
          status: 'active',
        },
      });

      const paymentId = generateCommerceId();
      const paidAt = new Date();
      const clinicNote = input.note?.trim()
        ? `[کلینیک] برگشت اعتبار — ${input.note.trim()}`
        : '[کلینیک] برگشت اعتبار';

      await tx.installmentPayment.create({
        data: {
          id: paymentId,
          planId: plan.id,
          amount: amountToman,
          method: 'manual',
          status: 'completed',
          trackId,
          note: clinicNote,
          paidAt,
        },
      });

      const remaining = remainingOnPlan({
        totalAmount: plan.totalAmount,
        paidAmount: newPlanPaid,
      });

      return {
        ok: true as const,
        idempotent: false as const,
        paymentId,
        planId: plan.id,
        amountToman,
        amountRial: amountToman * 10,
        trackId,
        remainingToman: remaining,
        remainingRial: remaining * 10,
        paidAt: paidAt.toISOString(),
      };
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'خطای ناشناخته';
    return { error: message };
  }
}

export { clinicDeductTrackId, clinicRefundTrackId };