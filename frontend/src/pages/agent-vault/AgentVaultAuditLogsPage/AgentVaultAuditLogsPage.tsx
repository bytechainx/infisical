import { FileText } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";
import { ProjectType } from "@app/hooks/api/projects/types";
import { ProjectAuditLogsTabs } from "@app/pages/project/AuditLogsPage/components";

export const AgentVaultAuditLogsPage = () => {
  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
      <PageTitle title="审计日志" />
      <PageHeader
        scope={ProjectType.AgentVault}
        icon={FileText}
        title="审计日志"
        description="查看此项目中的活动，以确保安全与合规。"
      />
      <ProjectAuditLogsTabs variant="av" />
    </div>
  );
};
