import { prisma } from '@/lib/prisma';
import { normalizePhoneDigits } from '@/lib/operations/phone';
import { mapInstallmentPlan } from '@/lib/commerce/mappers';
import type { InstallmentPlan } from '@/lib/patient';
import { remainingInstallment } from '@/lib/patient';

export async function lookupClinicPatient(input: {
  userId?: string | null;
  mobile?: string | null;
  nationalCode?: string | null;
}) {
  const userId = input.userId?.trim() || null;
  const phoneRaw = input.mobile?.trim() || null;
  const nationalId = input.nationalCode?.trim() || null;

  if (!userId && !phoneRaw && !nationalId) {
    return { error: 'حداقل یکی از userId، mobile یا nationalCode الزامی است.' as const };
  }

  let user = userId
    ? await prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true, dependents: { orderBy: { createdAt: 'asc' } } },
      })
    : null;

  if (!user && phoneRaw) {
    const phone = normalizePhoneDigits(phoneRaw);
    if (phone) {
      user = await prisma.user.findUnique({
        where: { phone },
        include: { profile: true, dependents: { orderBy: { createdAt: 'asc' } } },
      });
    }
  }

  if (!user && nationalId) {
    const profile = await prisma.patientProfile.findFirst({
      where: { nationalId },
      include: {
        user: { include: { profile: true, dependents: { orderBy: { createdAt: 'asc' } } } },
      },
    });
    if (profile?.user) user = profile.user;
    if (!user) {
      const dependent = await prisma.dependent.findFirst({
        where: { nationalId },
        include: {
          guardian: { include: { profile: true, dependents: { orderBy: { createdAt: 'asc' } } } },
        },
      });
      if (dependent?.guardian) user = dependent.guardian;
    }
  }

  if (!user) {
    return { error: 'کاربر یافت نشد.' as const };
  }

  const phone = user.phone;
  const loanRows = await prisma.installmentPlan.findMany({
    where: {
      phone,
      source: 'loan',
      status: 'active',
      deletedAt: null,
    },
    include: {
      scheduleItems: { orderBy: { index: 'asc' } },
      payments: { orderBy: { createdAt: 'desc' }, take: 5 },
    },
    orderBy: { createdAt: 'desc' },
  });

  const loans = loanRows.map((row) => {
    const mapped = mapInstallmentPlan(row) as InstallmentPlan;
    const remainingToman = remainingInstallment(mapped);
    return {
      ...mapped,
      remainingToman,
      remainingRial: remainingToman * 10,
    };
  });

  return {
    user: {
      id: user.id,
      phone: user.phone,
      name: user.name,
      nationalId: user.profile?.nationalId ?? null,
      fileNumber: user.profile?.fileNumber ?? null,
      patientStatus: user.profile?.status ?? null,
    },
    dependents: user.dependents.map((d) => ({
      id: d.id,
      name: d.name,
      nationalId: d.nationalId,
      relation: d.relation,
      fileNumber: d.fileNumber,
      birthDate: d.birthDate?.toISOString() ?? null,
    })),
    activeLoans: loans,
  };
}