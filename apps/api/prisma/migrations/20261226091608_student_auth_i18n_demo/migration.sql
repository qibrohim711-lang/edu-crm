-- CreateEnum
CREATE TYPE "Language" AS ENUM ('UZ', 'RU', 'EN');

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "isDemo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "preferredLanguage" "Language" NOT NULL DEFAULT 'UZ';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isDemo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "preferredLanguage" "Language" NOT NULL DEFAULT 'UZ';

-- CreateTable
CREATE TABLE "StudentCredential" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "username" VARCHAR(100) NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentNotification" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "type" VARCHAR(60) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" VARCHAR(1000) NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudentCredential_studentId_key" ON "StudentCredential"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentCredential_username_key" ON "StudentCredential"("username");

-- CreateIndex
CREATE INDEX "StudentCredential_isDemo_isActive_idx" ON "StudentCredential"("isDemo", "isActive");

-- CreateIndex
CREATE INDEX "StudentNotification_studentId_readAt_createdAt_idx" ON "StudentNotification"("studentId", "readAt", "createdAt");

-- CreateIndex
CREATE INDEX "User_isDemo_isActive_idx" ON "User"("isDemo", "isActive");

-- AddForeignKey
ALTER TABLE "StudentCredential" ADD CONSTRAINT "StudentCredential_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentNotification" ADD CONSTRAINT "StudentNotification_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
