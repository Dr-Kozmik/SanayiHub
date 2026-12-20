BEGIN;
SET LOCAL lock_timeout = '5s';
-- AlterTable
ALTER TABLE "AiUsage" ADD COLUMN     "inputTokens" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "outputTokens" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "successes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "thinkingTokens" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ResearchRelation" ADD COLUMN     "giverEvidence" "Evidence",
ADD COLUMN     "giverFlowType" TEXT,
ADD COLUMN     "giverForm" TEXT,
ADD COLUMN     "giverScope" TEXT,
ADD COLUMN     "giverSourceUrl" TEXT,
ADD COLUMN     "intermediaryFacilityStatus" TEXT,
ADD COLUMN     "materialLabel" TEXT,
ADD COLUMN     "receiverEvidence" "Evidence",
ADD COLUMN     "receiverFlowType" TEXT,
ADD COLUMN     "receiverForm" TEXT,
ADD COLUMN     "receiverMaterialId" UUID,
ADD COLUMN     "receiverScope" TEXT,
ADD COLUMN     "receiverSourceUrl" TEXT;

-- CreateTable
CREATE TABLE "AiConversation" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "zoneId" UUID NOT NULL,
    "companyId" UUID,
    "context" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiMessage" (
    "id" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "turn" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "sources" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnowledgeChunk" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "heading" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "zoneId" UUID,
    "public" BOOLEAN NOT NULL DEFAULT false,
    "embeddingModel" TEXT,
    "embeddingDimensions" INTEGER,

    CONSTRAINT "KnowledgeChunk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiConversation_userId_companyId_zoneId_idx" ON "AiConversation"("userId", "companyId", "zoneId");

-- CreateIndex
CREATE UNIQUE INDEX "AiMessage_conversationId_turn_key" ON "AiMessage"("conversationId", "turn");

-- CreateIndex
CREATE INDEX "KnowledgeChunk_source_version_idx" ON "KnowledgeChunk"("source", "version");

-- CreateIndex
CREATE INDEX "ResearchRelation_receiverMaterialId_idx" ON "ResearchRelation"("receiverMaterialId");

-- AddForeignKey
ALTER TABLE "ResearchRelation" ADD CONSTRAINT "ResearchRelation_receiverMaterialId_fkey" FOREIGN KEY ("receiverMaterialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiConversation" ADD CONSTRAINT "AiConversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiConversation" ADD CONSTRAINT "AiConversation_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "IndustrialZone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiConversation" ADD CONSTRAINT "AiConversation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiMessage" ADD CONSTRAINT "AiMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AiConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "KnowledgeChunk_search" ON "KnowledgeChunk" USING GIN
  (to_tsvector('turkish', heading || ' ' || content));
COMMIT;
