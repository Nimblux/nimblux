-- Non-Destructive Additive Migration v3
-- Adds immutable certificate layout/dimension snapshots, explicit opportunity verification default,
-- notification inbox index, batch config snapshot, and CertificateAsset library.

ALTER TABLE "Opportunity" ALTER COLUMN "verified" SET DEFAULT false;

ALTER TABLE "CertificateTemplate"
  ADD COLUMN IF NOT EXISTS "pagePreset" TEXT NOT NULL DEFAULT 'A4_LANDSCAPE';

ALTER TABLE "IssuedCertificate"
  ADD COLUMN IF NOT EXISTS "participantRole" TEXT,
  ADD COLUMN IF NOT EXISTS "layoutSnapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "backgroundSnapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "canvasWidth" INTEGER,
  ADD COLUMN IF NOT EXISTS "canvasHeight" INTEGER,
  ADD COLUMN IF NOT EXISTS "orientation" TEXT,
  ADD COLUMN IF NOT EXISTS "pagePreset" TEXT,
  ADD COLUMN IF NOT EXISTS "fontConfig" TEXT,
  ADD COLUMN IF NOT EXISTS "organizationLogoSnapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "signaturesSnapshot" TEXT;

ALTER TABLE "CertificateBatch"
  ADD COLUMN IF NOT EXISTS "configSnapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "cancelledAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "CertificateAsset" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "publicId" TEXT,
  "width" INTEGER,
  "height" INTEGER,
  "format" TEXT,
  "signatoryName" TEXT,
  "signatoryDesignation" TEXT,
  "signatoryOrg" TEXT,
  "visibility" TEXT NOT NULL DEFAULT 'PRIVATE',
  "isProtected" BOOLEAN NOT NULL DEFAULT false,
  "uploadedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CertificateAsset_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CertificateAsset_type_visibility_idx" ON "CertificateAsset"("type", "visibility");
CREATE INDEX IF NOT EXISTS "CertificateAsset_uploadedBy_createdAt_idx" ON "CertificateAsset"("uploadedBy", "createdAt");
CREATE INDEX IF NOT EXISTS "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'CertificateAsset_uploadedBy_fkey'
  ) THEN
    ALTER TABLE "CertificateAsset"
      ADD CONSTRAINT "CertificateAsset_uploadedBy_fkey"
      FOREIGN KEY ("uploadedBy") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
