-- Additive Migration v4: Custom Signature Library Versioning, Activation Status & Organizer Permissions

ALTER TABLE "CertificateAsset"
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "allowedOrganizerIds" TEXT;

CREATE INDEX IF NOT EXISTS "CertificateAsset_type_visibility_isActive_idx"
  ON "CertificateAsset"("type", "visibility", "isActive");
