import { Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";

import { v4Path } from "../../links";
import { CertManagerNotSetUp, useCertManagerProjectId } from "../components/certificate";
import { PoliciesTab } from "./policies-tab";
import { RequestsTab } from "./requests-tab";

const routeId = v4Path("/organizations/$orgId/cert-manager/approvals/");

const Approvals = () => {
  const { orgId } = useParams({ from: routeId });
  const { selectedTab } = useSearch({ from: routeId });
  const navigate = useNavigate();
  const { projectId, isPending } = useCertManagerProjectId(orgId);
  if (isPending) return <Loader size="page" label="正在加载证书审批" />;
  if (!projectId) return <CertManagerNotSetUp orgId={orgId} />;
  const tab = selectedTab === "policies" ? "policies" : "requests";
  return (
    <TooltipProvider>
      <Stack gap={24}>
        <PageHeader
          title="证书审批"
          description="审批策略会暂缓证书签发和吊销，直到审批人批准为止，类似于传统 PKI 中的注册机构审核。"
          tabs={
            <Tabs
              label="证书审批分区"
              value={tab}
              onValueChange={(next) =>
                navigate({
                  to: v4Path("/organizations/$orgId/cert-manager/approvals"),
                  params: { orgId },
                  search: { selectedTab: next }
                })
              }
              tabs={[
                { value: "requests", label: "请求" },
                { value: "policies", label: "策略" }
              ]}
            />
          }
        />
        {tab === "requests" ? (
          <RequestsTab orgId={orgId} projectId={projectId} />
        ) : (
          <PoliciesTab projectId={projectId} />
        )}
      </Stack>
    </TooltipProvider>
  );
};

export const ApprovalsPage = () => (
  <>
    <PageTitle title="证书审批" />
    <Approvals />
  </>
);
