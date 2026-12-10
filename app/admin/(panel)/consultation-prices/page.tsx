"use client";

import { AdminBadge, AdminTable } from "@/components/admin/AdminTable";
import { Button } from "@/components/ui/Button";
import { Card, FormInput, FormLabel } from "@/components/ui/Card";
import { DraftNumberInput } from "@/components/ui/DraftNumberInput";
import { TomanAmountInput } from "@/components/ui/TomanAmountInput";
import { fetchAdmin, putAdmin } from "@/lib/content/client";
import {
  DEFAULT_HOME_VISIT_TARIFFS,
  type HomeVisitTariffs,
} from "@/lib/consultation/home-visit";
import {
  PASTEUR_DATA,
  type ConsultationType,
  type SpecialtyTariffs,
} from "@/lib/data";
import { formatPrice } from "@/lib/utils";
import { resetConsultationPricingCache } from "@/lib/consultationPrice";
import { confirmAction } from "@/lib/ui/confirm-action";
import { useCallback, useEffect, useState } from "react";

function HomeVisitTariffInput({
  value,
  onCommit,
}: {
  value: number;
  onCommit: (priceNum: number) => void;
}) {
  const [preview, setPreview] = useState(value);

  useEffect(() => {
    setPreview(value);
  }, [value]);

  return (
    <div>
      <DraftNumberInput
        currency
        min={0}
        max={100_000_000}
        value={value}
        onCommit={(priceNum) => {
          onCommit(priceNum);
          setPreview(priceNum);
        }}
        onDraftChange={(next) => setPreview(next ?? value)}
        className="max-w-[160px]"
      />
      <p className="mt-1 text-xs font-bold text-teal-700">{formatPrice(preview)}</p>
    </div>
  );
}

export default function AdminConsultationPricesPage() {
  const [types, setTypes] = useState<ConsultationType[]>([]);
  const [tariffs, setTariffs] = useState<SpecialtyTariffs>({});
  const [homeVisitTariffs, setHomeVisitTariffs] = useState<HomeVisitTariffs>(
    DEFAULT_HOME_VISIT_TARIFFS,
  );
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [newId, setNewId] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newEmoji, setNewEmoji] = useState("💬");
  const [newPrice, setNewPrice] = useState("");

  const reload = useCallback(async () => {
    const data = await fetchAdmin<{
      consultationTypes: ConsultationType[];
      specialtyTariffs: SpecialtyTariffs;
      homeVisitTariffs?: HomeVisitTariffs;
    }>("/api/admin/content/consultation-pricing");
    setTypes(data.consultationTypes.map((type) => ({ ...type })));
    setTariffs({ ...data.specialtyTariffs });
    setHomeVisitTariffs({ ...DEFAULT_HOME_VISIT_TARIFFS, ...(data.homeVisitTariffs || {}) });
  }, []);

  useEffect(() => {
    void reload().catch((e) => setError(e instanceof Error ? e.message : "خطا"));
  }, [reload]);

  function updateType(index: number, priceNum: number) {
    setTypes((prev) =>
      prev.map((type, i) =>
        i === index
          ? {
              ...type,
              priceNum,
              price: `${priceNum.toLocaleString("fa-IR")} تومان`,
            }
          : type,
      ),
    );
  }

  function updateTariff(specialtyId: string, typeId: string, priceNum: number) {
    setTariffs((prev) => ({
      ...prev,
      [specialtyId]: {
        ...(prev[specialtyId] || {}),
        [typeId]: priceNum,
      },
    }));
  }

  function updateHomeVisitTariff(specialtyId: string, priceNum: number) {
    setHomeVisitTariffs((prev) => ({
      ...prev,
      [specialtyId]: priceNum,
    }));
  }

  function saveAll() {
    setSuccess("");
    void putAdmin("/api/admin/content/consultation-pricing", {
      consultationTypes: types.map((type) => ({
        ...type,
        priceNum: Number(type.priceNum || 0),
      })),
      specialtyTariffs: tariffs,
      homeVisitTariffs,
    })
      .then(() => reload())
      .then(() => {
        resetConsultationPricingCache();
        setSuccess("قیمت‌ها ذخیره شد.");
      })
      .catch((e) => setError(e instanceof Error ? e.message : "ذخیره ناموفق"));
  }

  function seedDefaultTypes() {
    setSuccess("");
    void putAdmin("/api/admin/content/consultation-pricing", {
      consultationTypes: PASTEUR_DATA.consultationTypes.map((t) => ({ ...t })),
      specialtyTariffs: tariffs,
    })
      .then(() => reload())
      .then(() => setSuccess("انواع پیش‌فرض مشاوره ایجاد شد."))
      .catch((e) => setError(e instanceof Error ? e.message : "ایجاد ناموفق"));
  }

  function resetDefaults() {
    if (!confirmAction("قیمت‌های مشاوره به پیش‌فرض بازنشانی شود؟")) return;
    setSuccess("");
    void putAdmin("/api/admin/content/consultation-pricing", {
      consultationTypes: PASTEUR_DATA.consultationTypes.map((t) => ({ ...t })),
      specialtyTariffs: { ...PASTEUR_DATA.specialtyTariffs },
    })
      .then(() => reload())
      .then(() => setSuccess("همه قیمت‌ها به پیش‌فرض بازگشت."))
      .catch((e) => setError(e instanceof Error ? e.message : "بازنشانی ناموفق"));
  }

  function addType() {
    const id = newId.trim().toLowerCase().replace(/\s+/g, "-");
    const label = newLabel.trim();
    const priceNum = Number(newPrice || 0);
    if (!id || !label) {
      setError("شناسه و عنوان نوع مشاوره الزامی است.");
      return;
    }
    if (types.some((t) => t.id === id)) {
      setError("این شناسه قبلاً ثبت شده است.");
      return;
    }
    setTypes((prev) => [
      ...prev,
      {
        id,
        label,
        emoji: newEmoji.trim() || "💬",
        desc: "",
        priceNum,
        price: `${priceNum.toLocaleString("fa-IR")} تومان`,
      },
    ]);
    setNewId("");
    setNewLabel("");
    setNewEmoji("💬");
    setNewPrice("");
    setError("");
    setSuccess("نوع به لیست اضافه شد — برای ذخیره دائمی «ذخیره قیمت‌ها» را بزنید.");
  }

  const hasTypes = types.length > 0;

  return (
    <div className="space-y-8">
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {success ? <p className="text-sm text-teal-700">{success}</p> : null}

      {!hasTypes ? (
        <Card hover={false} className="border-amber-200 bg-amber-50/80 p-5">
          <p className="font-bold text-amber-900">انواع مشاوره تعریف نشده</p>
          <p className="mt-2 text-sm leading-7 text-amber-900/90">
            پس از wipe دیتابیس، جدول <strong>ConsultationType</strong> خالی است. برای فعال‌سازی
            فرم مشاوره، انواع پیش‌فرض را ایجاد کنید یا نوع جدید اضافه کنید.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button type="button" onClick={seedDefaultTypes}>
              ایجاد انواع پیش‌فرض
            </Button>
          </div>
        </Card>
      ) : null}

      <div>
        <h2 className="mb-4 text-lg font-bold">قیمت پایه انواع مشاوره</h2>
        <AdminTable headers={["نوع", "شناسه", "قیمت (تومان)", "نمایش"]} empty="نوعی ثبت نشده.">
          {types.map((type, index) => (
            <tr key={type.id} className="border-t border-slate-100">
              <td className="px-4 py-3">
                {type.emoji} {type.label}
              </td>
              <td className="px-4 py-3 font-mono text-xs">{type.id}</td>
              <td className="px-4 py-3">
                <DraftNumberInput
                  currency
                  min={0}
                  max={100_000_000}
                  value={Number(type.priceNum || 0)}
                  onCommit={(priceNum) => updateType(index, priceNum)}
                  className="max-w-[160px]"
                />
              </td>
              <td className="px-4 py-3">{formatPrice(Number(type.priceNum || 0))}</td>
            </tr>
          ))}
        </AdminTable>
      </div>

      <Card hover={false} className="max-w-xl p-5">
        <h3 className="mb-3 font-bold">افزودن نوع مشاوره</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FormLabel>شناسه (انگلیسی)</FormLabel>
            <FormInput
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              placeholder="مثلاً video"
            />
          </div>
          <div>
            <FormLabel>عنوان</FormLabel>
            <FormInput
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="مثلاً ویزیت ویدیویی"
            />
          </div>
          <div>
            <FormLabel>ایموجی</FormLabel>
            <FormInput value={newEmoji} onChange={(e) => setNewEmoji(e.target.value)} />
          </div>
          <div>
            <FormLabel>قیمت پایه (تومان)</FormLabel>
            <TomanAmountInput min={0} value={newPrice} onChange={setNewPrice} />
          </div>
        </div>
        <Button type="button" className="mt-4 text-sm" onClick={addType}>
          افزودن به لیست
        </Button>
      </Card>

      {hasTypes ? (
        <div>
          <h2 className="mb-2 text-lg font-bold">تعرفه پزشکی عمومی</h2>
          <p className="mb-4 text-sm text-slate-600">
            ویزیت/مشاوره پزشک عمومی — معمولاً پایین‌تر از تخصص‌ها. کلید ذخیره:{" "}
            <code className="rounded bg-slate-100 px-1">general</code>
          </p>
          <Card hover={false} className="overflow-x-auto p-0">
            <table className="min-w-full text-sm">
              <thead className="bg-teal-50 text-right">
                <tr>
                  <th className="px-4 py-3 font-bold">پزشکی عمومی</th>
                  {types.map((type) => (
                    <th key={type.id} className="px-4 py-3 font-bold">
                      {type.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-100">
                  <td className="px-4 py-3 font-semibold">تعرفه عمومی</td>
                  {types.map((type) => (
                    <td key={type.id} className="px-4 py-3">
                      <DraftNumberInput
                        currency
                        min={0}
                        max={100_000_000}
                        value={Number(tariffs.general?.[type.id] || 0)}
                        onCommit={(priceNum) => updateTariff("general", type.id, priceNum)}
                        className="min-w-[120px]"
                      />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </Card>
        </div>
      ) : null}

      {hasTypes ? (
        <div>
          <h2 className="mb-2 text-lg font-bold">تعرفه تخصص × نوع ویزیت</h2>
          <p className="mb-4 text-sm text-slate-600">
            هر تخصص جدا از عمومی — معمولاً بالاتر از تعرفه پزشک عمومی.
          </p>
          <Card hover={false} className="overflow-x-auto p-0">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-right">
                <tr>
                  <th className="px-4 py-3 font-bold">تخصص</th>
                  {types.map((type) => (
                    <th key={type.id} className="px-4 py-3 font-bold">
                      {type.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PASTEUR_DATA.medicalSpecialties.map((specialty) => (
                  <tr key={String(specialty.id)} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-semibold">{specialty.name}</td>
                    {types.map((type) => (
                      <td key={type.id} className="px-4 py-3">
                        <DraftNumberInput
                          currency
                          min={0}
                          max={100_000_000}
                          value={Number(tariffs[String(specialty.id)]?.[type.id] || 0)}
                          onCommit={(priceNum) =>
                            updateTariff(String(specialty.id), type.id, priceNum)
                          }
                          className="min-w-[120px]"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      ) : (
        <Card hover={false} className="border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          پس از تعریف حداقل یک نوع مشاوره، جدول تعرفه تخصصی نمایش داده می‌شود.
        </Card>
      )}

      <div>
        <h2 className="mb-2 text-lg font-bold">تعرفه ویزیت پزشک در منزل</h2>
        <p className="mb-4 text-sm text-slate-600">
          مبلغ ثابت برای هر تخصص — بدون انتخاب نوع مشاوره (متنی/تصویری). در فرم{" "}
          <code className="rounded bg-slate-100 px-1">medical-home</code> استفاده می‌شود. پس از
          ویرایش از فیلد خارج شوید و «ذخیره قیمت‌ها» را بزنید.
        </p>
        <AdminTable headers={["تخصص", "شناسه", "تعرفه (تومان)"]} empty="">
          <tr className="border-t border-slate-100">
            <td className="px-4 py-3 font-semibold">پزشک عمومی</td>
            <td className="px-4 py-3 font-mono text-xs">general</td>
            <td className="px-4 py-3">
              <HomeVisitTariffInput
                value={Number(homeVisitTariffs.general || 0)}
                onCommit={(priceNum) => updateHomeVisitTariff("general", priceNum)}
              />
            </td>
          </tr>
          {PASTEUR_DATA.medicalSpecialties.map((specialty) => (
            <tr key={String(specialty.id)} className="border-t border-slate-100">
              <td className="px-4 py-3 font-semibold">{specialty.name}</td>
              <td className="px-4 py-3 font-mono text-xs">{String(specialty.id)}</td>
              <td className="px-4 py-3">
                <HomeVisitTariffInput
                  value={Number(homeVisitTariffs[String(specialty.id)] || 0)}
                  onCommit={(priceNum) => updateHomeVisitTariff(String(specialty.id), priceNum)}
                />
              </td>
            </tr>
          ))}
        </AdminTable>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={saveAll} disabled={!hasTypes}>
          ذخیره قیمت‌ها
        </Button>
        <Button variant="outline" onClick={resetDefaults} disabled={!hasTypes}>
          بازگشت به پیش‌فرض (قیمت + تعرفه)
        </Button>
        {!hasTypes ? (
          <Button variant="outline" onClick={seedDefaultTypes}>
            ایجاد انواع پیش‌فرض
          </Button>
        ) : null}
      </div>
    </div>
  );
}
