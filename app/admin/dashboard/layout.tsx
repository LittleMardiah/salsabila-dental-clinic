import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { isAdminTokenPayload } from '@/lib/admin-auth'
import { isAdminSessionVersionValid } from '@/lib/admin-session'
import { verifyJWT } from '@/lib/ServerAuth'

export const dynamic = 'force-dynamic'

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const token = cookies().get('token')?.value
  let hasFullAdminSession = false

  if (token) {
    try {
      const decoded = verifyJWT(token)
      if (isAdminTokenPayload(decoded)) {
        hasFullAdminSession = decoded.isDemo
          ? true
          : await isAdminSessionVersionValid(decoded.username, decoded.sessionVersion)
      }
    } catch {
      hasFullAdminSession = false
    }
  }

  if (!hasFullAdminSession) {
    redirect('/admin/login')
  }

  return <>{children}</>
}
