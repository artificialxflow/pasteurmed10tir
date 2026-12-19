const DEFAULT_ALLOWLIST = 'superadmin,ops,finance';

export function parseClinicPanelRoleIds(raw?: string | null): string[] {
  const value = raw?.trim() || DEFAULT_ALLOWLIST;
  return value.split(',').map((part) => part.trim()).filter(Boolean);
}

export function clinicPanelRoleAllowlist(): string[] {
  const fromEnv =
    process.env.NEXT_PUBLIC_CLINIC_PANEL_ROLE_IDS?.trim() ||
    process.env.CLINIC_PANEL_ROLE_IDS?.trim();
  return parseClinicPanelRoleIds(fromEnv);
}

export function canAccessClinicPanel(roleId: string): boolean {
  return clinicPanelRoleAllowlist().includes(roleId);
}

const DEFAULT_CLINIC_PANEL_URL = 'https://clinics.pasteur.plus';

export function resolveClinicPanelUrl(): string {
  return process.env.NEXT_PUBLIC_CLINIC_URL?.trim() || DEFAULT_CLINIC_PANEL_URL;
}

/** Query value for `/admin/login?redirect=clinic` */
export const CLINIC_LOGIN_REDIRECT_PARAM = 'clinic';

export function wantsClinicRedirectAfterLogin(redirectParam: string | null): boolean {
  return redirectParam === CLINIC_LOGIN_REDIRECT_PARAM;
}

export function redirectToClinicPanel(): void {
  window.location.href = resolveClinicPanelUrl();
}