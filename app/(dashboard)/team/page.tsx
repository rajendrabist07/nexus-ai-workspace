import { notFound } from "next/navigation";

import { TeamClient } from "@/components/team/team-client";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { prisma } from "@/lib/db";
import { can } from "@/constants/roles";

export default async function TeamPage() {
  const context = await getWorkspaceContext();
  if (!context) notFound();

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: context.workspace.id },
    include: {
      user: { select: { id: true, name: true, email: true, image: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const canManage = can(context.role, "member:manage");

  return (
    <TeamClient
      workspaceId={context.workspace.id}
      canManage={canManage}
      members={members.map((m) => ({
        id: m.id,
        name: m.user.name,
        email: m.user.email,
        image: m.user.image,
        role: m.role,
        status: m.status,
        joinedAt: m.joinedAt?.toISOString() ?? null,
        isOwner: m.role === "OWNER",
      }))}
    />
  );
}
