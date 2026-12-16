import { FileText } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3/platform";
import { ProjectType } from "@app/hooks/api/projects/types";
import { ProjectAuditLogsTabs } from "@app/pages/project/AuditLogsPage/components";

export const PamAuditLogsPage = () => {
  return (
    <div className="mx-auto mb-6 w-full max-w-8xl">
      <PageTitle title="审计日志" />
      <PageHeader
        scope={ProjectType.PAM}
        icon={FileText}
        title="审计日志"
        description="供安全与合规团队监控信息访问的审计日志。"
      />
      <ProjectAuditLogsTabs variant="pam" />
    </div>
  );
};
