-- AlterTable
ALTER TABLE "incident_reports"
ADD COLUMN "is_hidden" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "hidden_at" TIMESTAMPTZ;
