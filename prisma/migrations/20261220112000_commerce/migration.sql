-- CreateEnum
CREATE TYPE "ResourceType" AS ENUM ('RAW_MATERIAL', 'SURPLUS', 'USED_EQUIPMENT');

-- CreateEnum
CREATE TYPE "TradeType" AS ENUM ('SALE', 'BARTER', 'FREE');

-- CreateEnum
CREATE TYPE "VehicleMode" AS ENUM ('OWN', 'CONTRACTED', 'SHARED');

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "notifyLogistics" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyMatches" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyMessages" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "barterTerms" TEXT,
ADD COLUMN     "certificate" TEXT,
ADD COLUMN     "lot" TEXT,
ADD COLUMN     "resourceType" "ResourceType",
ADD COLUMN     "tradeType" "TradeType" NOT NULL DEFAULT 'SALE';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "dedupeKey" TEXT;

-- AlterTable
ALTER TABLE "Offer" ADD COLUMN     "barterTerms" TEXT,
ADD COLUMN     "tradeType" "TradeType" NOT NULL DEFAULT 'SALE';

-- AlterTable
ALTER TABLE "OfferRevision" ADD COLUMN     "barterTerms" TEXT;

-- AlterTable
ALTER TABLE "Shipment" ADD COLUMN     "capacityKg" INTEGER,
ADD COLUMN     "cargoClass" TEXT,
ADD COLUMN     "forklift" BOOLEAN,
ADD COLUMN     "permitNote" TEXT,
ADD COLUMN     "quoteSource" TEXT,
ADD COLUMN     "quoteValidUntil" TIMESTAMP(3),
ADD COLUMN     "requirements" TEXT,
ADD COLUMN     "vehicleLabel" TEXT,
ADD COLUMN     "vehicleMode" "VehicleMode" NOT NULL DEFAULT 'SHARED',
ADD COLUMN     "volumeM3" DECIMAL(18,3);

-- CreateTable
CREATE TABLE "ListingFavorite" (
    "userId" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingFavorite_pkey" PRIMARY KEY ("userId","listingId")
);

-- CreateTable
CREATE TABLE "MessageRead" (
    "userId" UUID NOT NULL,
    "messageId" UUID NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageRead_pkey" PRIMARY KEY ("userId","messageId")
);

-- CreateIndex
CREATE INDEX "ListingFavorite_listingId_idx" ON "ListingFavorite"("listingId");

-- CreateIndex
CREATE INDEX "MessageRead_messageId_idx" ON "MessageRead"("messageId");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");

-- AddForeignKey
ALTER TABLE "ListingFavorite" ADD CONSTRAINT "ListingFavorite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingFavorite" ADD CONSTRAINT "ListingFavorite_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageRead" ADD CONSTRAINT "MessageRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageRead" ADD CONSTRAINT "MessageRead_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

