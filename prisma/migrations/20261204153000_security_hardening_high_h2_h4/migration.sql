-- Security hardening for [H-2] (OAuth single-use nonce) and [H-4] (Admin session revocation)

-- 1. Server-side session revocation counter on AdminPreference
ALTER TABLE "AdminPreference"
  ADD COLUMN IF NOT EXISTS "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- 2. Persistent single-use nonces for Google OAuth callback state
CREATE TABLE IF NOT EXISTS "OAuthStateNonce" (
  "nonce" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "OAuthStateNonce_pkey" PRIMARY KEY ("nonce")
);

CREATE INDEX IF NOT EXISTS "OAuthStateNonce_expiresAt_idx"
  ON "OAuthStateNonce"("expiresAt");
