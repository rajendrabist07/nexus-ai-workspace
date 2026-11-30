import { notFound } from "next/navigation";

import { SettingsClient } from "@/components/settings/settings-client";
import { getWorkspaceContext } from "@/lib/workspace/context";
import { can } from "@/constants/roles";

export default async function SettingsPage() {
  const context = await getWorkspaceContext();
  if (!context) notFound();

  const { workspace, role } = context;

  return (
    <SettingsClient
      workspaceId={workspace.id}
      name={workspace.name}
      slug={workspace.slug}
      description={workspace.description}
      role={role}
      canManage={can(role, "workspace:manage")}
      canDelete={can(role, "settings:manage")}
    />
  );
}
