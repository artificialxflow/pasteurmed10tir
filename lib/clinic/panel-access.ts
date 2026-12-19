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

export function resolveClinicPanelUrl(): string {
  return process.env.NEXT_PUBLIC_CLINIC_URL?.trim() || 'https://clinic.pasteur.plus';
}