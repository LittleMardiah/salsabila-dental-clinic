-- Security & reliability hardening for [H-6] (one active queue per patient/day)
-- and [M-4] (idempotent H-1 follow-up email reminders).

-- 1. Enforce at most one active (WAITING/CALLED) queue per patient per clinic day
CREATE UNIQUE INDEX IF NOT EXISTS "Queue_one_active_per_patient_day_idx"
  ON "Queue" ("patientId", "date")
  WHERE "status" IN ('WAITING', 'CALLED');

-- 2. Track follow-up reminder email delivery to prevent duplicate cron sends
ALTER TABLE "MedicalVisit"
  ADD COLUMN IF NOT EXISTS "followUpNotifiedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "MedicalVisit_followUpDate_followUpNotifiedAt_idx"
  ON "MedicalVisit" ("followUpDate", "followUpNotifiedAt");
