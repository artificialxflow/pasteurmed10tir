"use client";

import { Logo } from "@/components/ui/Card";
import {
  canAccessAdminPath,
  firstAllowedAdminPath,
  hasPermission,
  type AdminPermission,
  type AdminSession,
} from "@/lib/adminAccess";
import { canAccessClinicPanel, resolveClinicPanelUrl } from "@/lib/clinic/panel-access";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

type NavItem = { href: string; label: string; permission: AdminPermission };

type NavGroup = { title: string; items: NavItem[] };

const navGroups: NavGroup[] = [
  {
    title: "عملیات",
    items: [
      { href: ROUTES.admin.dashboard, label: "داشبورد", permission: "dashboard" },
      { href: ROUTES.admin.bookings, label: "رزروها", permission: "bookings" },
      { href: ROUTES.admin.specialistReferrals, label: "ارجاع متخصص", permission: "specialistReferrals" },
      { href: ROUTES.admin.emergencyPhysicians, label: "لیست پرسنل اورژانس", permission: "specialistReferrals" },
      { href: ROUTES.admin.followUp, label: "فالوآپ", permission: "followUp" },
      { href: ROUTES.admin.pasteurWorkReports, label: "گزارش کار پاستور", permission: "followUp" },
      { href: ROUTES.admin.dentalAssistants, label: "دستیاران دندان", permission: "followUp" },
      { href: ROUTES.admin.consultations, label: "مشاوره‌ها", permission: "consultations" },
      { href: ROUTES.admin.homeVisits, label: "اعزام خانگی", permission: "fieldStaff" },
      { href: ROUTES.admin.staffCommissions, label: "پورسانت نیرو", permission: "fieldStaff" },
      { href: ROUTES.admin.patients, label: "تأیید کاربری", permission: "patients" },
      { href: ROUTES.admin.healthRecords, label: "پرونده سلامت", permission: "patients" },
      { href: ROUTES.admin.warrantyCards, label: "کارت گارانتی", permission: "patients" },
      { href: ROUTES.admin.reminders, label: "یادآورها", permission: "reminders" },
    ],
  },
  {
    title: "محتوا و خدمات",
    items: [
      { href: ROUTES.admin.services, label: "سرویس‌ها", permission: "services" },
      { href: ROUTES.admin.dentalEducation, label: "آموزش دندان", permission: "services" },
      { href: ROUTES.admin.laserServices, label: "لیزر", permission: "laserServices" },
      { href: ROUTES.admin.nursingServices, label: "پرستاری", permission: "nursingServices" },
      { href: ROUTES.admin.dentalTariffs, label: "تعرفه دندان", permission: "dental-tariffs" },
      { href: ROUTES.admin.competitorAnalysis, label: "تحلیل رقبا", permission: "dental-tariffs" },
      { href: ROUTES.admin.doctors, label: "پزشکان", permission: "doctors" },
      { href: ROUTES.admin.fieldStaff, label: "پرسنل میدانی", permission: "fieldStaff" },
      { href: ROUTES.admin.consultationPrices, label: "قیمت مشاوره", permission: "consultationPrices" },
      { href: ROUTES.admin.gallery, label: "گالری", permission: "gallery" },
      { href: ROUTES.admin.heroSlider, label: "اسلایدر صفحه اصلی", permission: "gallery" },
    ],
  },
  {
    title: "مالی",
    items: [
      { href: ROUTES.admin.memberships, label: "عضویت‌ها", permission: "memberships" },
      { href: ROUTES.admin.organizations, label: "سازمان‌ها", permission: "memberships" },
      { href: ROUTES.admin.wallets, label: "کیف اعتبار", permission: "wallets" },
      { href: ROUTES.admin.creditActivation, label: "فعال‌سازی اعتبار", permission: "wallets" },
      { href: ROUTES.admin.shop, label: "فروشگاه", permission: "shop" },
      { href: ROUTES.admin.commissions, label: "پورسانت‌ها", permission: "commissions" },
      { href: ROUTES.admin.staffCommissions, label: "پورسانت نیرو", permission: "commissions" },
      { href: ROUTES.admin.facilities, label: "تسهیلات", permission: "facilities" },
      { href: ROUTES.admin.insurances, label: "بیمه‌ها و استعلام", permission: "insurances" },
      { href: ROUTES.admin.installments, label: "اقساط", permission: "installments" },
    ],
  },
  {
    title: "رشد و همکاری",
    items: [
      { href: ROUTES.admin.club, label: "باشگاه", permission: "club" },
      { href: ROUTES.admin.visitors, label: "ویزیتورها", permission: "visitors" },
      { href: ROUTES.admin.marketingReports, label: "گزارش بازاریابی", permission: "visitors" },
      { href: ROUTES.admin.marketingInstitutions, label: "مؤسسات بازاریابی", permission: "visitors" },
      { href: ROUTES.admin.partners, label: "همکاری‌ها", permission: "partners" },
      { href: ROUTES.admin.reviews, label: "نظرات", permission: "reviews" },
      { href: ROUTES.admin.complaints, label: "شکایات", permission: "complaints" },
      { href: ROUTES.admin.support, label: "پشتیبانی", permission: "complaints" },
      { href: ROUTES.admin.help, label: "آموزش", permission: "help" },
      { href: ROUTES.admin.aiKnowledge, label: "دانش AI", permission: "aiKnowledge" },
      { href: ROUTES.admin.aiPending, label: "سوالات AI", permission: "aiKnowledge" },
    ],
  },
  {
    title: "امنیت",
    items: [{ href: ROUTES.admin.access, label: "سطح دسترسی", permission: "access" }],
  },
];

const titles: Record<string, string> = {
  [ROUTES.admin.dashboard]: "داشبورد آمار",
  [ROUTES.admin.bookings]: "مدیریت رزروها",
  [ROUTES.admin.consultations]: "درخواست‌های مشاوره و ویزیت",
  [ROUTES.admin.homeVisits]: "درخواست‌های اعزام خانگی",
  [ROUTES.admin.fieldStaff]: "پرسنل میدانی",
  [ROUTES.admin.staffCommissions]: "پورسانت کادر / پزشک / مشاور",
  [ROUTES.admin.reminders]: "یادآورهای هوشمند",
  [ROUTES.admin.services]: "مدیریت سرویس‌ها",
  [ROUTES.admin.dentalEducation]: "کلیپ‌های آموزشی دندان",
  [ROUTES.admin.laserServices]: "مدیریت خدمات لیزر",
  [ROUTES.admin.nursingServices]: "مدیریت خدمات پرستاری",
  [ROUTES.admin.dentalTariffs]: "تعرفه‌های دندانپزشکی",
  [ROUTES.admin.club]: "باشگاه مشتریان",
  [ROUTES.admin.gallery]: "مدیریت گالری نتایج",
  [ROUTES.admin.heroSlider]: "اسلایدر صفحه اصلی",
  [ROUTES.admin.visitors]: "مدیریت ویزیتورها و کد معرف",
  [ROUTES.admin.marketingReports]: "گزارش بازاریابی ویزیتورها",
  [ROUTES.admin.marketingInstitutions]: "مؤسسات بازاریابی",
  [ROUTES.admin.pasteurWorkReports]: "گزارش کار پاستور پلاس",
  [ROUTES.admin.dentalAssistants]: "دستیاران دندانپزشکی",
  [ROUTES.admin.emergencyPhysicians]: "لیست پرسنل اورژانس",
  [ROUTES.admin.commissions]: "گزارش پورسانت ویزیتورها",
  [ROUTES.admin.facilities]: "درخواست‌های تسهیلات تجهیزات",
  [ROUTES.admin.partners]: "درخواست‌های همکاری",
  [ROUTES.admin.doctors]: "مدیریت پزشکان",
  [ROUTES.admin.memberships]: "مدیریت عضویت",
  [ROUTES.admin.organizations]: "سازمان‌ها و قرارداد مجموعه",
  [ROUTES.admin.consultationPrices]: "قیمت مشاوره و تعرفه تخصصی",
  [ROUTES.admin.wallets]: "مدیریت کیف اعتبار",
  [ROUTES.admin.creditActivation]: "درخواست‌های فعال‌سازی کارت اعتباری",
  [ROUTES.admin.shop]: "مدیریت فروشگاه",
  [ROUTES.admin.access]: "مدیریت سطح دسترسی",
  [ROUTES.admin.insurances]: "بیمه‌ها و استعلام",
  [ROUTES.admin.reviews]: "نظرات پزشکان",
  [ROUTES.admin.complaints]: "شکایات بیماران",
  [ROUTES.admin.support]: "پشتیبانی / تیکت",
  [ROUTES.admin.help]: "آموزش سامانه",
  [ROUTES.admin.aiKnowledge]: "پایگاه دانش دستیار",
  [ROUTES.admin.aiPending]: "سوالات بدون پاسخ دستیار",
  [ROUTES.admin.installments]: "اقساط کاربران",
  [ROUTES.admin.patients]: "تأیید کاربری و فرانشیز",
  [ROUTES.admin.healthRecords]: "پرونده سلامت بیماران",
  [ROUTES.admin.warrantyCards]: "ثبت کارت گارانتی خدمات",
};

function titleFromPath(pathname: string) {
  if (pathname.startsWith(`${ROUTES.admin.organizations}/`)) {
    return "جزئیات سازمان";
  }
  return titles[pathname] || "پنل ادمین";
}

function pathMatchesItem(pathname: string, href: string) {
  if (pathname === href) return true;
  if (href === ROUTES.admin.dashboard) return false;
  return pathname.startsWith(`${href}/`);
}

function findGroupForPath(groups: NavGroup[], pathname: string): string | null {
  for (const group of groups) {
    if (group.items.some((item) => pathMatchesItem(pathname, item.href))) {
      return group.title;
    }
  }
  return null;
}

function NavLink({
  item,
  pathname,
}: {
  item: NavItem;
  pathname: string;
}) {
  const active = pathMatchesItem(pathname, item.href);
  return (
    <Link
      href={item.href}
      className={cn(
        "block rounded-xl px-3 py-2.5 text-[0.9375rem] font-semibold leading-snug transition-colors",
        active
          ? "bg-primary text-white shadow-sm shadow-primary/20"
          : "text-slate-700 hover:bg-primary-light hover:text-primary-dark",
      )}
    >
      {item.label}
    </Link>
  );
}

function SidebarNavGroup({
  group,
  pathname,
  open,
  onToggle,
}: {
  group: NavGroup;
  pathname: string;
  open: boolean;
  onToggle: () => void;
}) {
  const hasActiveChild = group.items.some((item) => pathMatchesItem(pathname, item.href));

  return (
    <div className="rounded-xl border border-transparent transition-colors">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-right text-sm font-semibold leading-snug transition-colors",
          open || hasActiveChild
            ? "bg-primary-light text-primary-dark"
            : "text-slate-700 hover:bg-slate-50 hover:text-slate-900",
        )}
      >
        <span>{group.title}</span>
        <span
          aria-hidden="true"
          className={cn(
            "shrink-0 text-xs text-slate-500 transition-transform duration-200",
            open && "rotate-180",
          )}
        >
          ▼
        </span>
      </button>
      {open ? (
        <div className="mt-1 space-y-0.5 border-r-2 border-primary/25 pr-1.5 mr-2.5">
          {group.items.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AdminShell({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [ready, setReady] = useState(false);
  const [openGroupTitle, setOpenGroupTitle] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const heading = title || titleFromPath(pathname);
  const clinicPanelUrl = resolveClinicPanelUrl();
  const showClinicPanelLink = session ? canAccessClinicPanel(session.roleId) : false;

  const visibleGroups = useMemo(() => {
    const permissions = session?.permissions || [];
    return navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => hasPermission(permissions, item.permission)),
      }))
      .filter((group) => group.items.length > 0);
  }, [session]);

  useEffect(() => {
    const activeGroup = findGroupForPath(visibleGroups, pathname);
    setOpenGroupTitle(activeGroup);
    setMobileNavOpen(false);
  }, [pathname, visibleGroups]);

  useEffect(() => {
    fetch("/api/admin/me", { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { session?: AdminSession };
        return data.session ?? null;
      })
      .then((current) => {
        if (!current) {
          router.replace(ROUTES.admin.login);
          return;
        }

        if (!canAccessAdminPath(current.permissions, pathname)) {
          router.replace(firstAllowedAdminPath(current.permissions));
          return;
        }

        setSession(current);
        setReady(true);
      });
  }, [router, pathname]);

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
    router.push(ROUTES.admin.login);
  }

  if (!ready || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">
        در حال بررسی ورود...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[linear-gradient(180deg,#f0f9fb_0%,#f1f5f9_40%,#f8fafc_100%)]">
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-l border-primary/15 bg-white/95 shadow-[_-8px_0_40px_-28px_rgb(107_143_239_/_0.25)] backdrop-blur lg:flex">
        <div className="border-b border-primary/10 px-5 py-5">
          <div className="flex items-center gap-3">
            <Logo className="h-12 w-auto max-w-[3.5rem]" />
            <div>
              <p className="text-base font-bold text-slate-900">پاستور پلاس</p>
              <p className="text-xs font-bold text-primary-dark">پنل مدیریت</p>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-primary/15 bg-primary-light/60 px-3 py-2">
            <p className="text-sm font-bold text-slate-900">{session.displayName}</p>
            <p className="text-xs font-bold text-primary-dark">{session.roleName}</p>
          </div>
        </div>
        <nav className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
          {visibleGroups.map((group) => (
            <SidebarNavGroup
              key={group.title}
              group={group}
              pathname={pathname}
              open={openGroupTitle === group.title}
              onToggle={() =>
                setOpenGroupTitle((prev) => (prev === group.title ? null : group.title))
              }
            />
          ))}
        </nav>
        <div className="border-t border-primary/10 p-4">
          {showClinicPanelLink ? (
            <a
              href={clinicPanelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-2 block rounded-xl border border-primary/25 bg-primary-light/80 px-3 py-2 text-center text-xs font-bold text-primary-dark hover:bg-primary-light"
            >
              پنل کلینیک پاستور
            </a>
          ) : null}
          <Link
            href={ROUTES.web.home}
            className="mb-2 block rounded-xl px-3 py-2 text-center text-xs font-bold text-primary-dark hover:bg-primary-light"
          >
            مشاهده سایت
          </Link>
          <button
            type="button"
            className="w-full rounded-xl border border-red-200 bg-white px-3 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-50"
            onClick={handleLogout}
          >
            خروج
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-primary/15/80 bg-white/90 px-4 py-4 backdrop-blur-md sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-primary-dark lg:hidden">
                {session.displayName} · {session.roleName}
              </p>
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{heading}</h1>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                className="rounded-full border border-primary/20 bg-white px-3 py-2 text-xs font-semibold text-primary-dark transition hover:bg-primary-light lg:hidden"
                onClick={() => setMobileNavOpen(true)}
              >
                منو
              </button>
              {showClinicPanelLink ? (
                <a
                  href={clinicPanelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden rounded-full border border-primary/30 bg-primary-light px-3 py-1.5 text-xs font-bold text-primary-dark transition hover:bg-primary-light/80 sm:inline-flex"
                >
                  پنل کلینیک پاستور
                </a>
              ) : null}
              <span className="hidden rounded-full border border-primary/20 bg-primary-light px-3 py-1 text-xs font-bold text-primary-dark sm:inline-flex">
                دسترسی بر اساس نقش
              </span>
              <Link
                href={ROUTES.web.home}
                className="rounded-full border border-primary/20 bg-white px-3 py-1.5 text-xs font-bold text-primary-dark transition hover:bg-primary-light lg:hidden"
              >
                سایت
              </Link>
              <button
                type="button"
                className="rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-50 lg:hidden"
                onClick={handleLogout}
              >
                خروج
              </button>
            </div>
          </div>
        </header>

        {mobileNavOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-slate-900/40"
              aria-label="بستن منو"
              onClick={() => setMobileNavOpen(false)}
            />
            <div className="absolute inset-y-0 right-0 flex w-[min(100%,20rem)] flex-col border-l border-primary/15 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-primary/10 px-4 py-4">
                <p className="font-bold text-slate-900">منوی ادمین</p>
                <button
                  type="button"
                  className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold"
                  onClick={() => setMobileNavOpen(false)}
                >
                  بستن
                </button>
              </div>
              <nav className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
                {visibleGroups.map((group) => (
                  <SidebarNavGroup
                    key={group.title}
                    group={group}
                    pathname={pathname}
                    open={openGroupTitle === group.title}
                    onToggle={() =>
                      setOpenGroupTitle((prev) => (prev === group.title ? null : group.title))
                    }
                  />
                ))}
              </nav>
            </div>
          </div>
        ) : null}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
