import { WebhookIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import { AccessRestrictedDialog, PageHeader } from "@app/components/v3";
import {
  ProjectPermissionAgentVaultHookActions,
  ProjectPermissionSub,
  useProjectPermission
} from "@app/context";
import { ProjectType } from "@app/hooks/api/projects/types";

import { HooksCard } from "./components/HooksCard";

export const AgentVaultHooksPage = () => {
  const { permission } = useProjectPermission();
  const canRead = permission.can(
    ProjectPermissionAgentVaultHookActions.Read,
    ProjectPermissionSub.AgentVaultHooks
  );

  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
      <PageTitle title="钩子" />

      <PageHeader
        scope={ProjectType.AgentVault}
        icon={WebhookIcon}
        title="钩子"
        description="让您自己的服务器允许或拒绝来自 Agent 的请求。"
      />
      {canRead ? (
        <HooksCard />
      ) : (
        <AccessRestrictedDialog
          missing={[
            {
              action: ProjectPermissionAgentVaultHookActions.Read,
              subject: ProjectPermissionSub.AgentVaultHooks,
              scope: "project"
            }
          ]}
        />
      )}
    </div>
  );
};
