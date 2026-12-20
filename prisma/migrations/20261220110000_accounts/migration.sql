-- CreateEnum
CREATE TYPE "Specialty" AS ENUM ('PROCUREMENT', 'LOGISTICS', 'ENERGY');

-- CreateEnum
CREATE TYPE "ClaimState" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "AccountAction" AS ENUM ('VERIFY', 'RESET', 'INVITE', 'MFA', 'RECOVERY');

-- CreateEnum
CREATE TYPE "DocumentPurpose" AS ENUM ('LISTING', 'SHIPMENT', 'CLAIM');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "verifiedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "id" UUID NOT NULL DEFAULT gen_random_uuid();

-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "specialty" "Specialty";

-- CreateTable
CREATE TABLE "OwnershipClaim" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "state" "ClaimState" NOT NULL DEFAULT 'PENDING',
    "reviewedBy" UUID,
    "decision" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OwnershipClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountTicket" (
    "id" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "action" "AccountAction" NOT NULL,
    "email" TEXT NOT NULL,
    "companyId" UUID,
    "access" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccountTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthLimit_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "PrivateDocument" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "targetId" UUID NOT NULL,
    "purpose" "DocumentPurpose" NOT NULL,
    "filename" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "checksum" TEXT NOT NULL,
    "content" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrivateDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OwnershipClaim_companyId_state_idx" ON "OwnershipClaim"("companyId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "AccountTicket_tokenHash_key" ON "AccountTicket"("tokenHash");

-- CreateIndex
CREATE INDEX "AccountTicket_email_action_idx" ON "AccountTicket"("email", "action");

-- CreateIndex
CREATE INDEX "AccountTicket_expiresAt_idx" ON "AccountTicket"("expiresAt");

-- CreateIndex
CREATE INDEX "AuthLimit_expiresAt_idx" ON "AuthLimit"("expiresAt");

-- CreateIndex
CREATE INDEX "PrivateDocument_purpose_targetId_idx" ON "PrivateDocument"("purpose", "targetId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_id_key" ON "Session"("id");

-- AddForeignKey
ALTER TABLE "OwnershipClaim" ADD CONSTRAINT "OwnershipClaim_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OwnershipClaim" ADD CONSTRAINT "OwnershipClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountTicket" ADD CONSTRAINT "AccountTicket_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivateDocument" ADD CONSTRAINT "PrivateDocument_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivateDocument" ADD CONSTRAINT "PrivateDocument_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


CREATE UNIQUE INDEX "one_pending_application" ON "OwnershipClaim" ("userId") WHERE state='PENDING';
CREATE UNIQUE INDEX "one_approved_claim" ON "OwnershipClaim" ("companyId") WHERE state='APPROVED';
CREATE UNIQUE INDEX "one_invite" ON "AccountTicket" ("companyId",email) WHERE action='INVITE';
