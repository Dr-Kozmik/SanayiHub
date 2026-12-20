-- CreateEnum
CREATE TYPE "MetricOrigin" AS ENUM ('METER', 'DECLARED', 'ESTIMATE', 'DEMO');

-- CreateEnum
CREATE TYPE "MetricKind" AS ENUM ('ELECTRICITY', 'GAS', 'WATER', 'RENEWABLE', 'PRODUCTION', 'WASTE', 'SCOPE1', 'SCOPE2', 'SCOPE3');

-- CreateTable
CREATE TABLE "MonthlyMetric" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "period" CHAR(7) NOT NULL,
    "kind" "MetricKind" NOT NULL,
    "value" DECIMAL(18,6) NOT NULL,
    "unit" TEXT NOT NULL,
    "origin" "MetricOrigin" NOT NULL,
    "source" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "factor" TEXT,
    "factorSource" TEXT,
    "factorVersion" TEXT,
    "benchmark" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonthlyMetric_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MonthlyMetric_kind_period_origin_benchmark_idx" ON "MonthlyMetric"("kind", "period", "origin", "benchmark");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyMetric_companyId_period_kind_origin_key" ON "MonthlyMetric"("companyId", "period", "kind", "origin");

-- AddForeignKey
ALTER TABLE "MonthlyMetric" ADD CONSTRAINT "MonthlyMetric_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MonthlyMetric" ADD CONSTRAINT "MonthlyMetric_value_check" CHECK ("value" >= 0),
 ADD CONSTRAINT "MonthlyMetric_period_check" CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
