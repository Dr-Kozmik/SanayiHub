-- Existing memberships and conversations share the legacy NULL scope.
-- Each invitation, ownership approval or role change issues a new private scope.
ALTER TABLE "Membership" ADD COLUMN "accessScope" UUID;
ALTER TABLE "AiConversation" ADD COLUMN "accessScope" UUID;
