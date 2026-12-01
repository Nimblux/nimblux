-- Non-destructive migration for Signature Studio V5 (modes, typed config, archive & duplication)
ALTER TABLE "CertificateAsset" ADD COLUMN IF NOT EXISTS "signatureMode" TEXT NOT NULL DEFAULT 'UPLOAD';
ALTER TABLE "CertificateAsset" ADD COLUMN IF NOT EXISTS "typedConfig" TEXT;
ALTER TABLE "CertificateAsset" ADD COLUMN IF NOT EXISTS "isArchived" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CertificateAsset" ADD COLUMN IF NOT EXISTS "duplicatedFromId" TEXT;
