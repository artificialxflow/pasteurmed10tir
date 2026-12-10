/** Format amount with fa-IR numerals and تومان suffix. */
export function formatPrice(amount: number): string {
  if (!amount) return 'رایگان';
  return `${amount.toLocaleString('fa-IR')} تومان`;
}

/** Format hour label for booking slots. */
export function formatHour(h: number): string {
  return `ساعت ${h}`;
}

/** Keep digits only (Persian/Arabic digits converted). */
export function normalizePhone(phone: string): string {
  return String(phone || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^\d]/g, '');
}

/** Alias for normalizing numeric text (fa/ar digits → ASCII digits). */
export function normalizeDigits(input: string): string {
  return normalizePhone(input);
}

/** fa-IR grouped digits for inputs/displays (0 → «۰», never «رایگان»). */
export function formatAmountFa(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  return Math.trunc(amount).toLocaleString('fa-IR');
}

/** Parse stored amount strings (digits or formatted labels) to integer toman. */
export function parseAmountToman(raw: string | number | null | undefined): number {
  if (raw == null || raw === '') return 0;
  if (typeof raw === 'number') return Number.isFinite(raw) ? Math.trunc(raw) : 0;
  const digits = normalizeDigits(String(raw));
  if (!digits) return 0;
  const n = Number(digits);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

/** Generate a mock entity id: PST-timestamp-random. */
export function generateId(): string {
  return `PST-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Join class names, skipping falsy values. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
