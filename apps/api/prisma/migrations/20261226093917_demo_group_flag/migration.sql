-- AlterTable
ALTER TABLE "StudentGroup" ADD COLUMN     "isDemo" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "StudentGroup_isDemo_isActive_idx" ON "StudentGroup"("isDemo", "isActive");
