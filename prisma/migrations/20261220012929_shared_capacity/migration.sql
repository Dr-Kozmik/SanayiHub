-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "Capacity" (
    "id" UUID NOT NULL,
    "externalId" TEXT,
    "companyId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "hourlyPriceMinor" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "opensAt" TIMESTAMP(3) NOT NULL,
    "closesAt" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "origin" "DataOrigin" NOT NULL,

    CONSTRAINT "Capacity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CapacityReservation" (
    "id" UUID NOT NULL,
    "capacityId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "status" "ReservationStatus" NOT NULL DEFAULT 'REQUESTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CapacityReservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Capacity_externalId_key" ON "Capacity"("externalId");

-- CreateIndex
CREATE INDEX "Capacity_companyId_idx" ON "Capacity"("companyId");

-- CreateIndex
CREATE INDEX "CapacityReservation_capacityId_startAt_idx" ON "CapacityReservation"("capacityId", "startAt");

-- CreateIndex
CREATE INDEX "CapacityReservation_companyId_idx" ON "CapacityReservation"("companyId");

-- AddForeignKey
ALTER TABLE "Capacity" ADD CONSTRAINT "Capacity_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CapacityReservation" ADD CONSTRAINT "CapacityReservation_capacityId_fkey" FOREIGN KEY ("capacityId") REFERENCES "Capacity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CapacityReservation" ADD CONSTRAINT "CapacityReservation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Onaylı rezervasyonlar aynı kapasitede çakışamaz (btree_gist: uuid eşitliği için)
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Capacity" ADD CONSTRAINT "capacity_window" CHECK ("closesAt" > "opensAt");
ALTER TABLE "CapacityReservation" ADD CONSTRAINT "reservation_window" CHECK ("endAt" > "startAt");
ALTER TABLE "CapacityReservation" ADD CONSTRAINT "capacity_no_overlap" EXCLUDE USING gist ("capacityId" WITH =, tsrange("startAt", "endAt") WITH &&) WHERE ("status" = 'APPROVED');
