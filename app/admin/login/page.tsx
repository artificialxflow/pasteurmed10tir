"use client";

import { Button } from "@/components/ui/Button";
import { Card, FormInput, FormLabel, Logo } from "@/components/ui/Card";
import { firstAllowedAdminPath, type AdminSession } from "@/lib/adminAccess";
import {
  CLINIC_LOGIN_REDIRECT_PARAM,
  redirectToClinicPanel,
  resolveClinicPanelUrl,
  wantsClinicRedirectAfterLogin,
} from "@/lib/clinic/panel-access";
import { ROUTES } from "@/lib/routes";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [session, setSession] = useState<AdminSession | null>(null);
  const [clinicAfterLogin, setClinicAfterLogin] = useState(() =>
    wantsClinicRedirectAfterLogin(searchParams.get("redirect")),
  );

  useEffect(() => {
    if (wantsClinicRedirectAfterLogin(searchParams.get("redirect"))) {
      setClinicAfterLogin(true);
    }
  }, [searchParams]);

  useEffect(() => {
    fetch("/api/admin/me", { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { session?: AdminSession };
        return data.session ?? null;
      })
      .then((current) => {
        if (!current) return;
        setSession(current);
        if (clinicAfterLogin) {
          redirectToClinicPanel();
          return;
        }
        router.replace(firstAllowedAdminPath(current.permissions));
      });
  }, [router, clinicAfterLogin]);

  function goToClinic() {
    if (session) {
      redirectToClinicPanel();
      return;
    }
    setClinicAfterLogin(true);
    const next = new URLSearchParams(searchParams.toString());
    next.set("redirect", CLINIC_LOGIN_REDIRECT_PARAM);
    router.replace(`${ROUTES.admin.login}?${next.toString()}`);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as { session?: AdminSession; error?: string };
      if (!res.ok || !data.session) {
        setError(data.error || "نام کاربری یا رمز عبور اشتباه است، یا حساب غیرفعال است.");
        return;
      }
      if (clinicAfterLogin) {
        redirectToClinicPanel();
        return;
      }
      router.push(firstAllowedAdminPath(data.session.permissions));
    } catch {
      setError("خطا در ارتباط با سرور.");
    }
  }

  return (
    <Card hover={false} className="w-full max-w-md border-primary/20 bg-white/95 p-8 shadow-[0_24px_60px_-36px_rgb(107_143_239_/_0.35)]">
      <div className="mb-8 text-center">
        <Logo className="mx-auto mb-4 h-20 w-auto max-w-[6rem]" />
        <p className="text-lg font-extrabold text-slate-900">پاستور پلاس</p>
        <h1 className="mt-1 text-base font-bold text-primary-dark">ورود به پنل مدیریت</h1>
        <p className="mt-2 text-xs text-slate-500">ورود با دیتابیس — سطح دسترسی بر اساس نقش</p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FormLabel>نام کاربری</FormLabel>
          <FormInput
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="username"
          />
        </div>
        <div>
          <FormLabel>رمز عبور</FormLabel>
          <FormInput
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </div>
        {clinicAfterLogin ? (
          <p className="rounded-xl border border-primary/20 bg-primary-light/50 px-3 py-2 text-xs font-semibold text-primary-dark">
            پس از ورود موفق، به پنل کلینیک ({resolveClinicPanelUrl()}) هدایت می‌شوید.
          </p>
        ) : null}
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button type="submit" className="w-full">
          ورود
        </Button>
      </form>
      <Button type="button" variant="outline" className="mt-3 w-full" onClick={goToClinic}>
        ورود به پنل کلینیک
      </Button>
      <Link
        href={ROUTES.web.home}
        className="mt-6 block text-center text-sm text-primary-dark hover:underline"
      >
        بازگشت به سایت
      </Link>
    </Card>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[linear-gradient(160deg,#e8e7ff_0%,#f5efeb_55%,#faf8f6_100%)] p-4">
      <Suspense
        fallback={
          <Card hover={false} className="w-full max-w-md border-primary/20 bg-white/95 p-8 text-center text-slate-500">
            در حال بارگذاری...
          </Card>
        }
      >
        <AdminLoginForm />
      </Suspense>
    </div>
  );
}