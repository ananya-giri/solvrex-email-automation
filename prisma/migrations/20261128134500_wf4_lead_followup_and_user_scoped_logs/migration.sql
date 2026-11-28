-- CreateTable (if missing on fresh DBs)
CREATE TABLE IF NOT EXISTS "AutomationLog" (
    "id" TEXT NOT NULL,
    "workflowName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "sender" TEXT NOT NULL,
    "subject" TEXT,
    "detail" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUCCESS',
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutomationLog_pkey" PRIMARY KEY ("id")
);

-- Add userId column to AutomationLog for per-user scoping
ALTER TABLE "AutomationLog" ADD COLUMN IF NOT EXISTS "userId" TEXT;

-- CreateTable (if missing on fresh DBs)
CREATE TABLE IF NOT EXISTS "AutomationWorkflowState" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "lastRunAt" TIMESTAMP(3),
    "totalRuns" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutomationWorkflowState_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AutomationWorkflowState_key_key" ON "AutomationWorkflowState"("key");

-- CreateTable (if missing on fresh DBs)
CREATE TABLE IF NOT EXISTS "LeadFollowUp" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emailAddress" TEXT NOT NULL,
    "sender" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "threadId" TEXT,
    "acknowledgedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reminderSentAt" TIMESTAMP(3),
    "followUpGapMs" INTEGER NOT NULL DEFAULT 172800000,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadFollowUp_pkey" PRIMARY KEY ("id")
);

-- Reconcile existing LeadFollowUp table (if created previously) while preserving rows
ALTER TABLE "LeadFollowUp" DROP CONSTRAINT IF EXISTS "LeadFollowUp_userId_fkey";
DROP INDEX IF EXISTS "LeadFollowUp_messageId_key";
DROP INDEX IF EXISTS "LeadFollowUp_userId_status_reminderDueAt_idx";

ALTER TABLE "LeadFollowUp" ADD COLUMN IF NOT EXISTS "emailAddress" TEXT;
ALTER TABLE "LeadFollowUp" ADD COLUMN IF NOT EXISTS "sender" TEXT;
ALTER TABLE "LeadFollowUp" ADD COLUMN IF NOT EXISTS "acknowledgedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "LeadFollowUp" ADD COLUMN IF NOT EXISTS "followUpGapMs" INTEGER NOT NULL DEFAULT 172800000;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'LeadFollowUp' AND column_name = 'leadEmail'
    ) THEN
        UPDATE "LeadFollowUp" lf
        SET
            "sender" = COALESCE(lf."sender", lf."leadEmail", 'unknown'),
            "emailAddress" = COALESCE(
                lf."emailAddress",
                (SELECT ca."emailAddress" FROM "ConnectedEmailAccount" ca WHERE ca."userId" = lf."userId" LIMIT 1),
                ''
            ),
            "acknowledgedAt" = COALESCE(lf."ackSentAt", lf."createdAt", CURRENT_TIMESTAMP)
        WHERE lf."sender" IS NULL OR lf."emailAddress" IS NULL;
    ELSE
        UPDATE "LeadFollowUp"
        SET
            "sender" = COALESCE("sender", 'unknown'),
            "emailAddress" = COALESCE("emailAddress", '')
        WHERE "sender" IS NULL OR "emailAddress" IS NULL;
    END IF;
END $$;

ALTER TABLE "LeadFollowUp" ALTER COLUMN "emailAddress" SET NOT NULL;
ALTER TABLE "LeadFollowUp" ALTER COLUMN "sender" SET NOT NULL;

ALTER TABLE "LeadFollowUp"
    DROP COLUMN IF EXISTS "ackSentAt",
    DROP COLUMN IF EXISTS "leadEmail",
    DROP COLUMN IF EXISTS "leadName",
    DROP COLUMN IF EXISTS "messageId",
    DROP COLUMN IF EXISTS "reminderDueAt",
    DROP COLUMN IF EXISTS "snippet";

-- CreateIndex (performance indexes + WF4 + user-scoped AutomationLog indexes)
CREATE INDEX IF NOT EXISTS "Campaign_userId_createdAt_idx" ON "Campaign"("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "Campaign_status_idx" ON "Campaign"("status");
CREATE INDEX IF NOT EXISTS "Document_campaignId_idx" ON "Document"("campaignId");
CREATE INDEX IF NOT EXISTS "EmailTemplate_userId_idx" ON "EmailTemplate"("userId");
CREATE INDEX IF NOT EXISTS "EmailJob_recipientId_idx" ON "EmailJob"("recipientId");
CREATE INDEX IF NOT EXISTS "EmailLog_jobId_createdAt_idx" ON "EmailLog"("jobId", "createdAt");
CREATE INDEX IF NOT EXISTS "AutomationLog_workflowName_createdAt_idx" ON "AutomationLog"("workflowName", "createdAt");
CREATE INDEX IF NOT EXISTS "AutomationLog_createdAt_idx" ON "AutomationLog"("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "AutomationLog_status_createdAt_idx" ON "AutomationLog"("status", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "AutomationLog_action_createdAt_idx" ON "AutomationLog"("action", "createdAt");
CREATE INDEX IF NOT EXISTS "AutomationLog_userId_createdAt_idx" ON "AutomationLog"("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "LeadFollowUp_status_acknowledgedAt_idx" ON "LeadFollowUp"("status", "acknowledgedAt");
CREATE INDEX IF NOT EXISTS "LeadFollowUp_userId_createdAt_idx" ON "LeadFollowUp"("userId", "createdAt" DESC);
