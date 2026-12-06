import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";

let prismaInstance: PrismaClient | null = null;

export function getE2EPrisma(): PrismaClient {
  if (prismaInstance) return prismaInstance;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required for E2E fixtures");
  }
  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  prismaInstance = new PrismaClient({ adapter });
  return prismaInstance;
}

export async function closeE2EPrisma() {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}

export async function seedOwnerViewerAndSecondWorkspace(params: {
  ownerEmail: string;
  viewerEmail: string;
}) {
  const prisma = getE2EPrisma();
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: params.ownerEmail },
  });
  const viewer = await prisma.user.findUniqueOrThrow({
    where: { email: params.viewerEmail },
  });

  const ownerMembership = await prisma.membership.findFirstOrThrow({
    where: { userId: owner.id, role: "OWNER" },
    include: { workspace: true },
  });
  const viewerOwnMembership = await prisma.membership.findFirstOrThrow({
    where: { userId: viewer.id, role: "OWNER" },
    include: { workspace: true },
  });

  // Make owner's workspace the newest so workspaces[0] for viewer resolves to ownerWorkspaceId
  await prisma.workspace.update({
    where: { id: ownerMembership.workspaceId },
    data: { createdAt: new Date(Date.now() + 60_000) },
  });

  await prisma.membership.upsert({
    where: {
      userId_workspaceId: {
        userId: viewer.id,
        workspaceId: ownerMembership.workspaceId,
      },
    },
    update: { role: "VIEWER" },
    create: {
      userId: viewer.id,
      workspaceId: ownerMembership.workspaceId,
      role: "VIEWER",
    },
  });

  const ownerDoc = await prisma.document.findFirstOrThrow({
    where: { workspaceId: ownerMembership.workspaceId, deletedAt: null },
  });

  return {
    ownerWorkspaceId: ownerMembership.workspaceId,
    secondWorkspaceId: viewerOwnMembership.workspaceId,
    ownerDocId: ownerDoc.id,
  };
}

export async function getOwnerWorkspaceIdByEmail(
  ownerEmail: string,
): Promise<string> {
  const prisma = getE2EPrisma();
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: ownerEmail },
  });
  const membership = await prisma.membership.findFirstOrThrow({
    where: { userId: owner.id, role: "OWNER" },
    orderBy: { joinedAt: "desc" },
  });
  return membership.workspaceId;
}

export async function setWorkspaceCreditsExhausted(workspaceId: string) {
  const prisma = getE2EPrisma();
  const sub = await prisma.subscription.findUniqueOrThrow({
    where: { workspaceId },
  });
  await prisma.subscription.update({
    where: { workspaceId },
    data: { creditsUsed: sub.monthlyCredits },
  });
}

export async function countUsageLogs(workspaceId: string): Promise<number> {
  const prisma = getE2EPrisma();
  return prisma.usageLog.count({ where: { workspaceId } });
}
