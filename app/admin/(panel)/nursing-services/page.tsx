"use client";

import { AdminTable } from "@/components/admin/AdminTable";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { Button } from "@/components/ui/Button";
import { Card, FormInput, FormTextarea } from "@/components/ui/Card";
import { DraftNumberInput } from "@/components/ui/DraftNumberInput";
import { fetchAdmin, putAdmin } from "@/lib/content/client";
import { PASTEUR_DATA, type NursingItem, type NursingService } from "@/lib/data";
import { confirmAction } from "@/lib/ui/confirm-action";
import { FormEvent, useCallback, useEffect, useState } from "react";

function makeNursingId(title: string) {
  return `nursing-${Date.now()}-${String(title || "").replace(/\s+/g, "-").slice(0, 16)}`;
}

function makeItemId(title: string) {
  return `item-${Date.now()}-${String(title || "").replace(/\s+/g, "-").slice(0, 12)}`;
}

function parsePriceFromLabel(raw?: string): number {
  if (!raw) return 0;
  const digits = String(raw)
    .replace(/[^\d۰-۹0-9]/g, "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
}

function normalizeNursingItem(item: NursingItem): NursingItem {
  const label = String(item.price || "").trim();
  let priceNum = Number(item.priceNum || 0);
  if (priceNum <= 0 && label) {
    priceNum = parsePriceFromLabel(label);
  }
  const price = label || (priceNum > 0 ? `${priceNum.toLocaleString("fa-IR")} تومان` : "");
  const emoji = String(item.emoji || "🩺").trim() || "🩺";
  return { ...item, emoji, priceNum, price: price || undefined };
}

export default function AdminNursingServicesPage() {
  const [services, setServices] = useState<NursingService[]>([]);
  const [expandedId, setExpandedId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [emoji, setEmoji] = useState("👩‍⚕️");
  const [price, setPrice] = useState("تماس برای هماهنگی");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const data = await fetchAdmin<{ items: NursingService[] }>("/api/admin/content/nursing");
    const next = data.items.map((s) => ({
      ...s,
      items: (s.items || []).map((item) => normalizeNursingItem({ ...item })),
    }));
    setServices(next);
    setExpandedId((prev) => prev || next[0]?.id || "");
  }, []);

  useEffect(() => {
    void reload().catch((e) => setError(e instanceof Error ? e.message : "خطا"));
  }, [reload]);

  async function persist(next: NursingService[]) {
    const cleaned = next
      .map((service) => ({
        ...service,
        id: service.id || makeNursingId(service.title),
        title: String(service.title || "").trim(),
        emoji: String(service.emoji || "👩‍⚕️").trim() || "👩‍⚕️",
        price: String(service.price || "تماس برای هماهنگی").trim(),
        description: String(service.description || "").trim(),
        image: String(service.image || "").trim() || undefined,
        active: service.active !== false,
        items: (service.items || [])
          .map((item) => normalizeNursingItem(item))
          .map((item) => ({
            ...item,
            id: item.id || makeItemId(item.title),
            title: String(item.title || "").trim(),
            priceNum: Number(item.priceNum || 0),
            price: String(item.price || "").trim() || undefined,
            unit: String(item.unit || "").trim() || undefined,
            active: item.active !== false,
          }))
          .filter((item) => item.title),
      }))
      .filter((service) => service.title);
    await putAdmin("/api/admin/content/nursing", { items: cleaned });
    await reload();
  }

  function updateCategory(index: number, patch: Partial<NursingService>) {
    setServices((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function updateItem(categoryIndex: number, itemIndex: number, patch: Partial<NursingItem>) {
    setServices((prev) =>
      prev.map((category, ci) => {
        if (ci !== categoryIndex) return category;
        const items = [...(category.items || [])];
        items[itemIndex] = { ...items[itemIndex], ...patch };
        return { ...category, items };
      }),
    );
  }

  function addItem(categoryIndex: number) {
    setServices((prev) =>
      prev.map((category, ci) => {
        if (ci !== categoryIndex) return category;
        const items = [...(category.items || [])];
        items.push({
          id: makeItemId("new"),
          title: "خدمت جدید",
          emoji: "🩺",
          priceNum: 0,
          price: "",
          unit: "",
          active: true,
        });
        return { ...category, items };
      }),
    );
  }

  function deleteItem(categoryIndex: number, itemIndex: number) {
    if (!confirmAction("این آیتم پرستاری حذف شود؟")) return;
    setServices((prev) =>
      prev.map((category, ci) => {
        if (ci !== categoryIndex) return category;
        return {
          ...category,
          items: (category.items || []).filter((_, ii) => ii !== itemIndex),
        };
      }),
    );
  }

  function deleteCategory(index: number) {
    if (!confirmAction("این دسته پرستاری حذف شود؟")) return;
    void persist(services.filter((_, i) => i !== index)).catch((e) =>
      setError(e instanceof Error ? e.message : "حذف ناموفق"),
    );
  }

  function saveAll() {
    void persist(services).catch((e) => setError(e instanceof Error ? e.message : "ذخیره ناموفق"));
  }

  function addCategory(e: FormEvent) {
    e.preventDefault();
    void persist([
      ...services,
      {
        id: makeNursingId(title),
        title: title.trim(),
        emoji: emoji.trim() || "👩‍⚕️",
        price: price.trim() || "تماس برای هماهنگی",
        description: description.trim(),
        image: image.trim() || undefined,
        active: true,
        items: [],
      },
    ])
      .then(() => {
        setTitle("");
        setEmoji("👩‍⚕️");
        setPrice("تماس برای هماهنگی");
        setDescription("");
        setImage("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "افزودن ناموفق"));
  }

  function resetDefaults() {
    if (!confirmAction("خدمات پرستاری به پیش‌فرض بازنشانی شود؟")) return;
    void persist(
      PASTEUR_DATA.nursingServices.map((s) => ({
        ...s,
        items: s.items.map((item) => ({ ...item })),
        active: true,
      })),
    ).catch((e) => setError(e instanceof Error ? e.message : "بازنشانی ناموفق"));
  }

  return (
    <div className="space-y-8">
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <Card hover={false} className="bg-white p-6">
        <h2 className="mb-4 font-bold">افزودن دسته پرستاری</h2>
        <form onSubmit={addCategory} className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <FormInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان دسته"
            required
          />
          <FormInput
            value={emoji}
            onChange={(e) => setEmoji(e.target.value)}
            placeholder="آیکن"
          />
          <FormInput
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="برچسب قیمت پیش‌فرض"
          />
          <ImageUploadField
            value={image}
            onChange={setImage}
            placeholder="تصویر دسته (اختیاری)"
          />
          <FormTextarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="توضیح"
            className="md:col-span-2 min-h-[86px]"
          />
          <Button type="submit" className="md:col-span-2">
            افزودن دسته
          </Button>
        </form>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">دسته‌ها و تعرفه‌ها</h2>
        <button
          type="button"
          onClick={resetDefaults}
          className="rounded-full border-2 border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-white"
        >
          بازنشانی به پیش‌فرض
        </button>
      </div>

      {services.map((service, categoryIndex) => (
        <Card key={service.id} hover={false} className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
            <button
              type="button"
              className="text-sm font-bold text-slate-800"
              onClick={() =>
                setExpandedId(expandedId === service.id ? "" : service.id)
              }
            >
              {service.emoji} {service.title}
            </button>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={service.active !== false}
                  onChange={(e) =>
                    updateCategory(categoryIndex, { active: e.target.checked })
                  }
                />
                فعال
              </label>
              <button
                type="button"
                className="text-xs font-bold text-red-600"
                onClick={() => deleteCategory(categoryIndex)}
              >
                حذف دسته
              </button>
            </div>
          </div>

          {expandedId === service.id ? (
            <div className="space-y-4 p-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <FormInput
                  value={service.title || ""}
                  onChange={(e) => updateCategory(categoryIndex, { title: e.target.value })}
                  placeholder="عنوان"
                />
                <FormInput
                  value={service.emoji || ""}
                  onChange={(e) => updateCategory(categoryIndex, { emoji: e.target.value })}
                  placeholder="آیکن"
                />
                <FormInput
                  value={service.price || ""}
                  onChange={(e) => updateCategory(categoryIndex, { price: e.target.value })}
                  placeholder="برچسب قیمت پیش‌فرض"
                />
                <FormInput
                  value={service.image || ""}
                  onChange={(e) => updateCategory(categoryIndex, { image: e.target.value })}
                  placeholder="URL تصویر"
                />
                <FormTextarea
                  value={service.description || ""}
                  onChange={(e) =>
                    updateCategory(categoryIndex, { description: e.target.value })
                  }
                  placeholder="توضیح"
                  className="md:col-span-2 min-h-[72px]"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold">آیتم‌های قیمت‌دار</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    برای پرداخت آنلاین، «قیمت (عدد)» را حتماً وارد کنید. برچسب فقط نمایش است.
                  </p>
                </div>
                <Button
                  type="button"
                  className="text-xs"
                  onClick={() => addItem(categoryIndex)}
                >
                  افزودن آیتم
                </Button>
              </div>

              <AdminTable
                headers={["آیکن", "عنوان", "قیمت (عدد)", "برچسب قیمت", "واحد", "فعال", "عملیات"]}
                empty="آیتمی ثبت نشده — برچسب پیش‌فرض نمایش داده می‌شود."
              >
                {(service.items || []).map((item, itemIndex) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="px-4 py-3">
                      <FormInput
                        className="max-w-[72px] text-center text-xs"
                        value={item.emoji || ""}
                        onChange={(e) =>
                          updateItem(categoryIndex, itemIndex, { emoji: e.target.value })
                        }
                        placeholder="🩺"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <FormInput
                        className="text-xs"
                        value={item.title || ""}
                        onChange={(e) =>
                          updateItem(categoryIndex, itemIndex, { title: e.target.value })
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <DraftNumberInput
                        currency
                        className="text-xs"
                        min={0}
                        max={100_000_000}
                        value={Number(item.priceNum || 0)}
                        onCommit={(priceNum) =>
                          updateItem(categoryIndex, itemIndex, {
                            priceNum,
                            price:
                              priceNum > 0
                                ? `${priceNum.toLocaleString("fa-IR")} تومان`
                                : item.price,
                          })
                        }
                        placeholder="قیمت پرداخت (تومان)"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <FormInput
                        className="text-xs"
                        value={item.price || ""}
                        onChange={(e) =>
                          updateItem(categoryIndex, itemIndex, { price: e.target.value })
                        }
                        placeholder="مثلاً ۲۲۰,۰۰۰ تومان"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <FormInput
                        className="text-xs"
                        value={item.unit || ""}
                        onChange={(e) =>
                          updateItem(categoryIndex, itemIndex, { unit: e.target.value })
                        }
                        placeholder="هر بار"
                      />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={item.active !== false}
                        onChange={(e) =>
                          updateItem(categoryIndex, itemIndex, { active: e.target.checked })
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="text-xs font-bold text-red-600"
                        onClick={() => deleteItem(categoryIndex, itemIndex)}
                      >
                        حذف
                      </button>
                    </td>
                  </tr>
                ))}
              </AdminTable>
            </div>
          ) : null}
        </Card>
      ))}

      <Button type="button" onClick={saveAll}>
        ذخیره همه تغییرات
      </Button>
    </div>
  );
}
