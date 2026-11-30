-- AlterTable
-- Add the invitation fields to WorkspaceMember so that pending invites can
-- be stored and accepted without a matching User row yet.
ALTER TABLE "WorkspaceMember"
    ADD COLUMN "invitedBy" TEXT,
    ADD COLUMN "invitedEmail" TEXT,
    ADD COLUMN "inviteToken" TEXT;

-- CreateIndex
-- inviteToken is unique but nullable; NULLs are allowed to repeat, so multiple
-- accepted members can have no token while each pending invite is unique.
CREATE UNIQUE INDEX "WorkspaceMember_inviteToken_key"
    ON "WorkspaceMember"("inviteToken");
