import { useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";
import { useProject } from "@app/context";

import { PolicyTab } from "./components/PolicyTab";
import { RequestsTab } from "./components/RequestsTab";

export const ApprovalsPage = () => {
  const { currentProject } = useProject();
  const { selectedTab } = useSearch({
    from: "/_authenticate/_inject-org-details/_org-layout/organizations/$orgId/cert-manager/_cert-manager-layout/approvals/"
  });

  const activeTab = selectedTab || "requests";

  return (
    <div className="mx-auto flex flex-col justify-between bg-page text-foreground-inverse">
      <PageTitle title="证书审批" />
      <link rel="icon" href="/infisical.ico" />
      <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
        <PageHeader
          scope={currentProject.type}
          title="证书审批"
          description="定义必须由谁审批证书操作，并跟踪每个请求从提交到处理完成的全过程。"
        />
        <div>
          {activeTab === "requests" && <RequestsTab />}
          {activeTab === "policies" && <PolicyTab />}
        </div>
      </div>
    </div>
  );
};
