type AdminPreferenceRecord = {
  googleAccessToken?: string | null
  googleRefreshToken?: string | null
  googleTokenExpiry?: Date | null
  [key: string]: unknown
}

type PatientAccountRecord = {
  resetTokenHash?: string | null
  resetTokenExpiresAt?: Date | null
  resetAttempts?: number
  [key: string]: unknown
}

/**
 * Backups are downloaded, uploaded to Drive, and stored on disk. OAuth access
 * and refresh tokens are credentials and must never be part of that payload.
 * The rest of the preference record (e.g. hiddenMenus) is still backed up.
 */
export function sanitizeAdminPreferences<T extends AdminPreferenceRecord>(preferences: T[]) {
  return preferences.map((preference) => {
    const {
      googleAccessToken: _accessToken,
      googleRefreshToken: _refreshToken,
      googleTokenExpiry: _tokenExpiry,
      ...safePreference
    } = preference
    return safePreference
  })
}

/**
 * Ephemeral OTP / password-reset tickets must never be exported into backups.
 * Account credentials (hashed password, email, sessionVersion) are kept so a
 * restore does not wipe out Patient Portal accounts via cascade delete.
 */
export function sanitizePatientAccounts<T extends PatientAccountRecord>(accounts: T[]) {
  return accounts.map((account) => ({
    ...account,
    resetTokenHash: null,
    resetTokenExpiresAt: null,
    resetAttempts: 0,
  }))
}
