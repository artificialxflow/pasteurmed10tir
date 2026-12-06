import { AdminBadge } from "@/components/admin/AdminTable";
import { creditGradeTone } from "@/lib/zohal/credit-grade";

export function CreditGradeCell({
  grade,
  score,
  description,
  status,
}: {
  grade?: string | null;
  score?: number | null;
  description?: string | null;
  status?: string | null;
}) {
  if (grade || score != null) {
    return (
      <div className="space-y-1">
        {grade ? (
          <AdminBadge tone={creditGradeTone(grade)}>{`گرید ${grade}`}</AdminBadge>
        ) : null}
        {description ? (
          <p className="text-[11px] leading-4 text-slate-600">{description}</p>
        ) : null}
        {score != null ? (
          <p className="text-[11px] text-slate-500">
            امتیاز {score.toLocaleString("fa-IR")}
          </p>
        ) : null}
      </div>
    );
  }

  if (status === "otp_pending") {
    return <span className="text-[11px] text-amber-800">منتظر کد تأیید</span>;
  }
  if (status === "credit_disabled") {
    return <span className="text-[11px] text-amber-800">سرویس غیرفعال</span>;
  }
  if (status === "passed" || status === "partial") {
    return <span className="text-[11px] text-slate-500">گرید در پاسخ زحل نیست</span>;
  }
  return <span className="text-slate-400">—</span>;
}
