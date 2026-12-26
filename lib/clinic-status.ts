import { prisma } from '@/lib/prisma'

export const CLINIC_STATUS_ID = 1

export type ClinicStatusValue = {
  isOpen: boolean
  demoPortalEnabled: boolean
  updatedAt: string | null
}

const FALLBACK_STATUS: ClinicStatusValue = {
  isOpen: true,
  demoPortalEnabled: true,
  updatedAt: null,
}

/**
 * Reads the singleton status row. Before a migration is applied the clinic is
 * treated as open, so public pages never break on deploy.
 */
export async function readClinicStatus(): Promise<ClinicStatusValue> {
  try {
    const status = await prisma.clinicStatus.findUnique({
      where: { id: CLINIC_STATUS_ID },
      select: { isOpen: true, demoPortalEnabled: true, updatedAt: true },
    })
    if (!status) return FALLBACK_STATUS
    return {
      isOpen: status.isOpen,
      demoPortalEnabled: status.demoPortalEnabled,
      updatedAt: status.updatedAt.toISOString(),
    }
  } catch {
    return FALLBACK_STATUS
  }
}

/** Upserts the singleton status row used by the dashboard, landing page, and demo portal. */
export async function writeClinicStatus(
  updates: { isOpen?: boolean; demoPortalEnabled?: boolean },
  adminId: string
) {
  const data: { isOpen?: boolean; demoPortalEnabled?: boolean; updatedBy: string } = {
    updatedBy: adminId,
  }
  if (typeof updates.isOpen === 'boolean') data.isOpen = updates.isOpen
  if (typeof updates.demoPortalEnabled === 'boolean') {
    data.demoPortalEnabled = updates.demoPortalEnabled
  }

  return prisma.clinicStatus.upsert({
    where: { id: CLINIC_STATUS_ID },
    update: data,
    create: {
      id: CLINIC_STATUS_ID,
      isOpen: updates.isOpen ?? true,
      demoPortalEnabled: updates.demoPortalEnabled ?? true,
      updatedBy: adminId,
    },
    select: { isOpen: true, demoPortalEnabled: true, updatedAt: true },
  })
}
