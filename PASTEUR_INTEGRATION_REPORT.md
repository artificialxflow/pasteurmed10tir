# Pasteur.plus ↔ Clinic (`clinic.pasteur.plus`) — گزارش یکپارچه‌سازی

این سند پیاده‌سازی سمت **pasteur.plus** را برای SSO ادمین، لینک پنل کلینیک و APIهای داخلی سرور-به-سرور شرح می‌دهد. اسکیمای PostgreSQL **`clinic`** دست‌نخورده است؛ تمام داده‌ها از اسکیمای **`public`** خوانده/نوشته می‌شوند.

---

## متغیرهای محیطی مشترک

| متغیر | کاربرد |
|--------|--------|
| `SESSION_SECRET` | امضای HMAC-SHA256 توکن کوکی ادمین/بیمار (باید روی **هر دو** deploy یکسان باشد). |
| `ADMIN_SESSION_COOKIE` | نام کوکی نشست ادمین (پیش‌فرض: `pasteur_admin_session`). |
| `COOKIE_DOMAIN` | دامنه کوکی برای SSO بین ساب‌دامین‌ها (مثال: `.pasteur.plus`). |
| `INTERNAL_API_SECRET` | مقدار هدر `x-internal-secret` برای APIهای `/api/internal/clinic/*`. |
| `NEXT_PUBLIC_CLINIC_URL` | مقصد لینک «پنل کلینیک پاستور» (پیش‌فرض: `https://clinic.pasteur.plus`). |
| `CLINIC_PANEL_ROLE_IDS` | allowlist نقش‌های مجاز لینک (پیش‌فرض: `superadmin,ops,finance`). برای UI کلاینت در بیلد، در صورت نیاز `NEXT_PUBLIC_CLINIC_PANEL_ROLE_IDS` با همان مقدار تنظیم شود. |

---

## SSO — کوکی نشست ادمین

### Payload

پس از لاگین موفق (`POST /api/admin/login`)، کوکی حاوی توکن زیر است:

```json
{ "adminUserId": "<cuid AdminUser.id>" }
```

### ساختار توکن

`base64url(JSON).hex(hmac-sha256(base64url, SESSION_SECRET))`

پیاده‌سازی: `lib/auth/session.ts` (`encodeSession` / `decodeSession` با `timingSafeEqual` روی امضا).

### ویژگی‌های کوکی (ادمین)

- `httpOnly: true`
- `sameSite: lax`
- `secure: true` در `NODE_ENV=production`
- `path: /`
- `domain`: از `COOKIE_DOMAIN` اگر تنظیم شده باشد
- `maxAge`: ۱۴ روز

کلینیک با همان `SESSION_SECRET` و نام کوکی (`ADMIN_SESSION_COOKIE`) می‌تواند `adminUserId` را استخراج و کاربر را از جدول `public."AdminUser"` بارگذاری کند.

---

## جداول و فیلدهای `public` (مرجع lookup و وام)

| مفهوم در API کلینیک | مدل Prisma / جدول | فیلد واقعی |
|---------------------|-------------------|------------|
| کاربر | `User` | `id`, `phone`, `name` |
| کد ملی بیمار اصلی | `PatientProfile` | `nationalId` (نه `nationalCode`) |
| موبایل | `User` | `phone` (نرمال‌سازی با `normalizePhoneDigits`) |
| افراد تحت تکفل | `Dependent` | `guardianUserId`, `name`, `nationalId`, `relation`, … |
| طرح وام فعال | `InstallmentPlan` | `source = loan` (enum)، `status = active`، `deletedAt IS NULL` |
| مانده اعتبار | `InstallmentPlan` | `totalAmount - paidAmount` (**تومان**، `Int`) |
| ثبت idempotency | `InstallmentPayment` | `trackId` با پیشوند `clinic:` یا `clinic:refund:` |

### تبدیل ریال ↔ تومان

- ورودی کلینیک: **`amountRial`**
- ذخیره در DB: **`amountToman = Math.round(amountRial / 10)`**
- پاسخ APIها معمولاً هر دو `amountToman` و `amountRial` (`× 10`) را برمی‌گردانند.

---

## APIهای داخلی

همه مسیرها نیازمند هدر:

```http
x-internal-secret: <INTERNAL_API_SECRET>
```

مقایسه با `timingSafeEqual` در `lib/clinic/internal-auth.ts`.

### 1) `GET /api/internal/clinic/patients/lookup`

**Query:** حداقل یکی از `userId` | `mobile` | `nationalCode` (کد ملی → `nationalId`).

**نمونه درخواست**

```http
GET /api/internal/clinic/patients/lookup?mobile=09121234567
x-internal-secret: ***
```

**نمونه پاسخ 200**

```json
{
  "user": {
    "id": "clx…",
    "phone": "09121234567",
    "name": "…",
    "nationalId": "0012345678",
    "fileNumber": "…",
    "patientStatus": "approved"
  },
  "dependents": [
    {
      "id": "…",
      "name": "…",
      "nationalId": "…",
      "relation": "فرزند",
      "fileNumber": null,
      "birthDate": null
    }
  ],
  "activeLoans": [
    {
      "id": "…",
      "phone": "09121234567",
      "source": "loan",
      "status": "active",
      "totalAmount": 50000000,
      "paidAmount": 1000000,
      "remainingToman": 49000000,
      "remainingRial": 490000000
    }
  ]
}
```

### 2) `POST /api/internal/clinic/loans/deduct`

**Body**

```json
{
  "planId": "commerce-…",
  "amountRial": 1500000,
  "idempotencyKey": "visit-2026-001-charge",
  "note": "اختیاری — شرح فاکتور کلینیک"
}
```

**Idempotency:** `InstallmentPayment.trackId = clinic:{idempotencyKey}` — در همان `$transaction` با `findFirst`؛ در صورت وجود، پاسخ موفق idempotent.

**نمونه پاسخ 200**

```json
{
  "ok": true,
  "idempotent": false,
  "paymentId": "…",
  "planId": "commerce-…",
  "amountToman": 150000,
  "amountRial": 1500000,
  "trackId": "clinic:visit-2026-001-charge",
  "remainingToman": 48850000,
  "remainingRial": 488500000,
  "paidAt": "2026-03-19T12:00:00.000Z"
}
```

### 3) `POST /api/internal/clinic/loans/refund`

همان فیلدهای body؛ `trackId = clinic:refund:{idempotencyKey}`.

برگشت از `paidAmount` طرح و اقساط (از آخرین قسط پرداخت‌شده)؛ طرح پس از refund در وضعیت `active` می‌ماند.

---

## فایل‌های تغییر یافته / اضافه‌شده

| فایل | نقش |
|------|-----|
| `lib/auth/session.ts` | env کوکی + `COOKIE_DOMAIN` |
| `proxy.ts` | نام کوکی از env |
| `components/admin/AdminShell.tsx` | لینک «پنل کلینیک پاستور» |
| `lib/clinic/internal-auth.ts` | اعتبارسنجی `x-internal-secret` |
| `lib/clinic/panel-access.ts` | allowlist نقش + URL کلینیک |
| `lib/clinic/patient-lookup.ts` | منطق lookup |
| `lib/clinic/loan-clinic-ledger.ts` | deduct / refund اتمیک |
| `lib/clinic/rial-toman.ts` | تبدیل ریال/تومان |
| `app/api/internal/clinic/patients/lookup/route.ts` | GET lookup |
| `app/api/internal/clinic/loans/deduct/route.ts` | POST deduct |
| `app/api/internal/clinic/loans/refund/route.ts` | POST refund |
| `PASTEUR_INTEGRATION_REPORT.md` | همین سند |

---

## استقرار

پس از deploy روی Runflare:

1. `SESSION_SECRET`, `ADMIN_SESSION_COOKIE`, `COOKIE_DOMAIN=.pasteur.plus` را روی **pasteur.plus** و **clinic.pasteur.plus** هم‌تراز کنید.
2. `INTERNAL_API_SECRET` را فقط روی سرورها (نه `NEXT_PUBLIC_*`) تنظیم کنید.
3. از شبکه داخلی یا با secret معتبر، سه endpoint را smoke-test کنید.