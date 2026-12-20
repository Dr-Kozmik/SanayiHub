-- CreateEnum
CREATE TYPE "DataOrigin" AS ENUM ('DEMO', 'RESEARCH', 'USER');

-- CreateEnum
CREATE TYPE "Visibility" AS ENUM ('PUBLIC', 'ZONE', 'PRIVATE');

-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('PENDING', 'ACTIVE', 'HIDDEN');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ZONE_MANAGER', 'COMPANY_ADMIN', 'COMPANY_MEMBER');

-- CreateEnum
CREATE TYPE "FlowDirection" AS ENUM ('INPUT', 'OUTPUT');

-- CreateEnum
CREATE TYPE "Evidence" AS ENUM ('REPORTED', 'INFERRED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ListingKind" AS ENUM ('SUPPLY', 'NEED');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "LegalClass" AS ENUM ('PRODUCT', 'BY_PRODUCT', 'WASTE', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('ELIGIBLE', 'NEEDS_REVIEW', 'REJECTED');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "AgreementStatus" AS ENUM ('AGREED', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('PLANNED', 'CONFIRMED', 'PICKED_UP', 'DELIVERED', 'CANCELLED');

-- AlterTable
ALTER TABLE "IndustrialZone" ADD COLUMN     "demoScene" TEXT;

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isPlatformAdmin" BOOLEAN NOT NULL DEFAULT false,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "tokenHash" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "Role" NOT NULL,
    "companyId" UUID,
    "zoneId" UUID,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Company" (
    "id" UUID NOT NULL,
    "externalId" TEXT,
    "zoneId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sector" TEXT,
    "website" TEXT,
    "activityType" TEXT,
    "description" TEXT,
    "products" TEXT[],
    "processes" TEXT[],
    "duplicateNote" TEXT,
    "sourceUrl" TEXT,
    "origin" "DataOrigin" NOT NULL,
    "visibility" "Visibility" NOT NULL DEFAULT 'PUBLIC',
    "status" "CompanyStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Facility" (
    "id" UUID NOT NULL,
    "externalId" TEXT,
    "companyId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "footprint" JSONB,
    "lat" DOUBLE PRECISION,
    "lon" DOUBLE PRECISION,
    "heightM" DOUBLE PRECISION,
    "geoSource" TEXT,

    CONSTRAINT "Facility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Material" (
    "id" UUID NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "note" TEXT,
    "origin" "DataOrigin" NOT NULL,

    CONSTRAINT "Material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResourceFlow" (
    "id" UUID NOT NULL,
    "externalKey" TEXT,
    "companyId" UUID NOT NULL,
    "materialId" UUID NOT NULL,
    "direction" "FlowDirection" NOT NULL,
    "flowType" TEXT NOT NULL,
    "process" TEXT,
    "form" TEXT,
    "purity" TEXT,
    "quantity" DECIMAL(18,3),
    "unit" TEXT,
    "period" TEXT,
    "evidence" "Evidence" NOT NULL,
    "scope" TEXT,
    "rationale" TEXT,
    "sourceUrl" TEXT,
    "accessedAt" DATE,
    "origin" "DataOrigin" NOT NULL,
    "visibility" "Visibility" NOT NULL DEFAULT 'PUBLIC',

    CONSTRAINT "ResourceFlow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResearchRelation" (
    "id" UUID NOT NULL,
    "externalId" TEXT NOT NULL,
    "giverId" UUID NOT NULL,
    "receiverId" UUID NOT NULL,
    "materialId" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "preprocessing" TEXT,
    "rationale" TEXT,
    "toVerify" TEXT,
    "evidence" "Evidence" NOT NULL,
    "sourceUrl" TEXT,

    CONSTRAINT "ResearchRelation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Listing" (
    "id" UUID NOT NULL,
    "externalId" TEXT,
    "companyId" UUID NOT NULL,
    "materialId" UUID NOT NULL,
    "kind" "ListingKind" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "form" TEXT,
    "grade" TEXT,
    "acceptedGrades" TEXT[],
    "quantity" DECIMAL(18,3) NOT NULL,
    "reservedQuantity" DECIMAL(18,3) NOT NULL DEFAULT 0,
    "unit" TEXT NOT NULL,
    "unitPriceMinor" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "availableFrom" DATE,
    "availableUntil" DATE,
    "legalClass" "LegalClass" NOT NULL DEFAULT 'UNKNOWN',
    "status" "ListingStatus" NOT NULL DEFAULT 'DRAFT',
    "origin" "DataOrigin" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompatibilityRule" (
    "id" UUID NOT NULL,
    "fromMaterialId" UUID NOT NULL,
    "toMaterialId" UUID NOT NULL,
    "note" TEXT NOT NULL,
    "origin" "DataOrigin" NOT NULL,

    CONSTRAINT "CompatibilityRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Match" (
    "id" UUID NOT NULL,
    "supplyId" UUID NOT NULL,
    "needId" UUID NOT NULL,
    "status" "MatchStatus" NOT NULL,
    "score" INTEGER NOT NULL,
    "checks" JSONB NOT NULL,
    "components" JSONB NOT NULL,
    "distanceM" INTEGER,
    "rulesVersion" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchFeedback" (
    "id" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "useful" BOOLEAN NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Offer" (
    "id" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "sellerId" UUID NOT NULL,
    "buyerId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "turnCompanyId" UUID NOT NULL,
    "quantity" DECIMAL(18,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "unitPriceMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "status" "OfferStatus" NOT NULL DEFAULT 'PENDING',
    "version" INTEGER NOT NULL DEFAULT 1,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfferRevision" (
    "id" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "byCompanyId" UUID NOT NULL,
    "quantity" DECIMAL(18,3) NOT NULL,
    "unitPriceMinor" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OfferRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "link" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Agreement" (
    "id" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "status" "AgreementStatus" NOT NULL DEFAULT 'AGREED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Agreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Carrier" (
    "id" UUID NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "vehicle" TEXT NOT NULL,
    "capacityKg" INTEGER NOT NULL,
    "baseFeeMinor" INTEGER NOT NULL,
    "perKmMinor" INTEGER NOT NULL,
    "authorizedNote" TEXT,
    "origin" "DataOrigin" NOT NULL,

    CONSTRAINT "Carrier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shipment" (
    "id" UUID NOT NULL,
    "agreementId" UUID NOT NULL,
    "carrierId" UUID,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'PLANNED',
    "loadKg" DECIMAL(18,3) NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "windowEnd" TIMESTAMP(3) NOT NULL,
    "distanceM" INTEGER,
    "quoteMinor" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "pickedUpAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "pickupProof" TEXT,
    "deliveryProof" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImpactFactor" (
    "id" UUID NOT NULL,
    "materialId" UUID NOT NULL,
    "version" TEXT NOT NULL,
    "kgCo2ePerKg" DECIMAL(12,4) NOT NULL,
    "source" TEXT NOT NULL,
    "origin" "DataOrigin" NOT NULL,

    CONSTRAINT "ImpactFactor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImpactEstimate" (
    "agreementId" UUID NOT NULL,
    "massKg" DECIMAL(18,3) NOT NULL,
    "avoidedKgCo2e" DECIMAL(18,3),
    "factorVersion" TEXT,
    "factorSource" TEXT,
    "formula" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImpactEstimate_pkey" PRIMARY KEY ("agreementId")
);

-- CreateTable
CREATE TABLE "EnergyReading" (
    "companyId" UUID NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "minutes" INTEGER NOT NULL,
    "kwh" DECIMAL(14,3) NOT NULL,
    "origin" "DataOrigin" NOT NULL,
    "sourceNote" TEXT NOT NULL,

    CONSTRAINT "EnergyReading_pkey" PRIMARY KEY ("companyId","startAt")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "companyId" UUID,
    "zoneId" UUID,
    "action" TEXT NOT NULL,
    "entityId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiUsage" (
    "day" DATE NOT NULL,
    "scope" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AiUsage_pkey" PRIMARY KEY ("day","scope")
);

-- CreateTable
CREATE TABLE "AiCache" (
    "key" TEXT NOT NULL,
    "output" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiCache_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_companyId_key" ON "Membership"("userId", "companyId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_zoneId_key" ON "Membership"("userId", "zoneId");

-- CreateIndex
CREATE UNIQUE INDEX "Company_externalId_key" ON "Company"("externalId");

-- CreateIndex
CREATE INDEX "Company_zoneId_status_name_idx" ON "Company"("zoneId", "status", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Facility_externalId_key" ON "Facility"("externalId");

-- CreateIndex
CREATE INDEX "Facility_companyId_idx" ON "Facility"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "Material_externalId_key" ON "Material"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "ResourceFlow_externalKey_key" ON "ResourceFlow"("externalKey");

-- CreateIndex
CREATE INDEX "ResourceFlow_companyId_idx" ON "ResourceFlow"("companyId");

-- CreateIndex
CREATE INDEX "ResourceFlow_materialId_direction_idx" ON "ResourceFlow"("materialId", "direction");

-- CreateIndex
CREATE UNIQUE INDEX "ResearchRelation_externalId_key" ON "ResearchRelation"("externalId");

-- CreateIndex
CREATE INDEX "ResearchRelation_giverId_idx" ON "ResearchRelation"("giverId");

-- CreateIndex
CREATE INDEX "ResearchRelation_receiverId_idx" ON "ResearchRelation"("receiverId");

-- CreateIndex
CREATE INDEX "ResearchRelation_materialId_idx" ON "ResearchRelation"("materialId");

-- CreateIndex
CREATE UNIQUE INDEX "Listing_externalId_key" ON "Listing"("externalId");

-- CreateIndex
CREATE INDEX "Listing_status_kind_materialId_idx" ON "Listing"("status", "kind", "materialId");

-- CreateIndex
CREATE INDEX "Listing_companyId_idx" ON "Listing"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "CompatibilityRule_fromMaterialId_toMaterialId_key" ON "CompatibilityRule"("fromMaterialId", "toMaterialId");

-- CreateIndex
CREATE INDEX "Match_needId_idx" ON "Match"("needId");

-- CreateIndex
CREATE UNIQUE INDEX "Match_supplyId_needId_key" ON "Match"("supplyId", "needId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchFeedback_matchId_userId_key" ON "MatchFeedback"("matchId", "userId");

-- CreateIndex
CREATE INDEX "Offer_sellerId_idx" ON "Offer"("sellerId");

-- CreateIndex
CREATE INDEX "Offer_buyerId_idx" ON "Offer"("buyerId");

-- CreateIndex
CREATE UNIQUE INDEX "Offer_createdById_idempotencyKey_key" ON "Offer"("createdById", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "OfferRevision_offerId_version_key" ON "OfferRevision"("offerId", "version");

-- CreateIndex
CREATE INDEX "Message_offerId_createdAt_idx" ON "Message"("offerId", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_companyId_createdAt_idx" ON "Notification"("companyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Agreement_offerId_key" ON "Agreement"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "Carrier_externalId_key" ON "Carrier"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_agreementId_key" ON "Shipment"("agreementId");

-- CreateIndex
CREATE UNIQUE INDEX "ImpactFactor_materialId_version_key" ON "ImpactFactor"("materialId", "version");

-- CreateIndex
CREATE INDEX "AuditLog_zoneId_createdAt_idx" ON "AuditLog"("zoneId", "createdAt");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "IndustrialZone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "IndustrialZone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facility" ADD CONSTRAINT "Facility_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceFlow" ADD CONSTRAINT "ResourceFlow_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceFlow" ADD CONSTRAINT "ResourceFlow_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResearchRelation" ADD CONSTRAINT "ResearchRelation_giverId_fkey" FOREIGN KEY ("giverId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResearchRelation" ADD CONSTRAINT "ResearchRelation_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResearchRelation" ADD CONSTRAINT "ResearchRelation_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompatibilityRule" ADD CONSTRAINT "CompatibilityRule_fromMaterialId_fkey" FOREIGN KEY ("fromMaterialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompatibilityRule" ADD CONSTRAINT "CompatibilityRule_toMaterialId_fkey" FOREIGN KEY ("toMaterialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_supplyId_fkey" FOREIGN KEY ("supplyId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_needId_fkey" FOREIGN KEY ("needId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchFeedback" ADD CONSTRAINT "MatchFeedback_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchFeedback" ADD CONSTRAINT "MatchFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferRevision" ADD CONSTRAINT "OfferRevision_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "Agreement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_carrierId_fkey" FOREIGN KEY ("carrierId") REFERENCES "Carrier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImpactFactor" ADD CONSTRAINT "ImpactFactor_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImpactEstimate" ADD CONSTRAINT "ImpactEstimate_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "Agreement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnergyReading" ADD CONSTRAINT "EnergyReading_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Veri bütünlüğü kısıtları
ALTER TABLE "Membership" ADD CONSTRAINT "membership_target" CHECK (
  ("role" = 'ZONE_MANAGER' AND "zoneId" IS NOT NULL AND "companyId" IS NULL) OR
  ("role" <> 'ZONE_MANAGER' AND "companyId" IS NOT NULL AND "zoneId" IS NULL));
ALTER TABLE "Listing" ADD CONSTRAINT "listing_quantity" CHECK ("quantity" > 0 AND "reservedQuantity" >= 0 AND "reservedQuantity" <= "quantity");
ALTER TABLE "Listing" ADD CONSTRAINT "listing_price" CHECK ("unitPriceMinor" IS NULL OR "unitPriceMinor" >= 0);
ALTER TABLE "Offer" ADD CONSTRAINT "offer_values" CHECK ("quantity" > 0 AND "unitPriceMinor" >= 0 AND "sellerId" <> "buyerId");
ALTER TABLE "Shipment" ADD CONSTRAINT "shipment_values" CHECK ("loadKg" > 0 AND "windowEnd" > "windowStart");
ALTER TABLE "EnergyReading" ADD CONSTRAINT "reading_values" CHECK ("kwh" >= 0 AND "minutes" > 0);
