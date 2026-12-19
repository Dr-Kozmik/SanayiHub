CREATE TABLE "IndustrialZone" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IndustrialZone_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "IndustrialZone_slug_key" ON "IndustrialZone"("slug");
