-- AlterTable
ALTER TABLE "work_orders" ADD COLUMN     "completed_at" TIMESTAMPTZ,
ADD COLUMN     "duration_seconds" INTEGER,
ADD COLUMN     "started_at" TIMESTAMPTZ;
