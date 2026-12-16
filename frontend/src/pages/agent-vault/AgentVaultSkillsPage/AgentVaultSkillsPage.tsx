import { BookOpenTextIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import { AccessRestrictedDialog, PageHeader } from "@app/components/v3";
import {
  ProjectPermissionAgentVaultSkillActions,
  ProjectPermissionSub,
  useProjectPermission
} from "@app/context";
import { canManageAgentVaultSkills } from "@app/helpers/agentVaultPermissions";
import { ProjectType } from "@app/hooks/api/projects/types";

import { SkillsCard } from "./components/SkillsCard";

export const AgentVaultSkillsPage = () => {
  const { permission } = useProjectPermission();

  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
      <PageTitle title="技能" />

      <PageHeader
        scope={ProjectType.AgentVault}
        icon={BookOpenTextIcon}
        title="技能"
        description="保存代理遵循的指令，并通过访问包进行分发。"
      />
      {canManageAgentVaultSkills(permission) ? (
        <SkillsCard />
      ) : (
        <AccessRestrictedDialog
          missing={[
            {
              action: ProjectPermissionAgentVaultSkillActions.Edit,
              subject: ProjectPermissionSub.AgentVaultSkills,
              scope: "project"
            }
          ]}
        />
      )}
    </div>
  );
};
