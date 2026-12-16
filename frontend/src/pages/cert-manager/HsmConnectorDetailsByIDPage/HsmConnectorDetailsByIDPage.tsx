import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { ProjectPermissionCan } from "@app/components/permissions";
import { PageHeader } from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization } from "@app/context";
import {
  ProjectPermissionHsmConnectorActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { useGetHsmConnectorById, useTestHsmConnector } from "@app/hooks/api/hsmConnectors";
import { ProjectType } from "@app/hooks/api/projects/types";

import { DeleteHsmConnectorDialog } from "../SettingsPage/components/HsmConnectorsTab/DeleteHsmConnectorDialog";
import { EditHsmConnectorSheet } from "../SettingsPage/components/HsmConnectorsTab/EditHsmConnectorSheet";
import { HsmConnectorLinkedResourcesSection, HsmConnectorOverviewSection } from "./components";

const Page = () => {
  const { currentOrg } = useOrganization();
  const navigate = useNavigate();
  const { connectorId } = useParams({
    from: ROUTE_PATHS.CertManager.HsmConnectorDetailsByIDPage.id
  });

  const { data: connector } = useGetHsmConnectorById(connectorId);
  const testMutation = useTestHsmConnector();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const navigateBackToList = () => {
    navigate({
      to: "/organizations/$orgId/cert-manager/settings",
      params: { orgId: currentOrg.id },
      search: { selectedTab: "hsm-connectors" }
    });
  };

  const handleTest = async () => {
    if (!connector) return;
    try {
      const result = await testMutation.mutateAsync({ connectorId: connector.id });
      if (result.ok) {
        createNotification({
          type: "success",
          text: "HSM 连接器已验证。网关已连接至 HSM，且插槽在线。"
        });
      } else {
        const failed = result.members.find((m) => !m.ok);
        createNotification({
          type: "error",
          text:
            failed && !failed.ok
              ? `验证失败（${failed.errorCode}）：${failed.errorMessage}`
              : "通过 HSM 验证失败。"
        });
      }
    } catch (err) {
      createNotification({
        type: "error",
        text: err instanceof Error ? err.message : "验证 HSM 连接器失败"
      });
    }
  };

  return (
    <div className="mx-auto flex flex-col justify-between bg-page text-foreground-inverse">
      {connector && (
        <ProjectPermissionCan
          renderGuardBanner
          I={ProjectPermissionHsmConnectorActions.Read}
          a={ProjectPermissionSub.HsmConnectors}
        >
          {(isAllowed) =>
            isAllowed ? (
              <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
                <PageHeader
                  backLink={
                    <Link
                      to="/organizations/$orgId/cert-manager/settings"
                      params={{ orgId: currentOrg.id }}
                      search={{ selectedTab: "hsm-connectors" }}
                    >
                      <ChevronLeftIcon className="size-4" />
                      HSM 连接器
                    </Link>
                  }
                  scope={ProjectType.CertificateManager}
                  description={connector.description || "硬件安全模块连接器"}
                  title={connector.name}
                />
                <div className="flex flex-col gap-5 lg:flex-row">
                  <div className="w-full lg:max-w-[24rem]">
                    <HsmConnectorOverviewSection
                      connector={connector}
                      onTest={handleTest}
                      onEdit={() => setIsEditOpen(true)}
                      onDelete={() => setIsDeleteOpen(true)}
                      isTesting={testMutation.isPending}
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-y-5">
                    <HsmConnectorLinkedResourcesSection connectorId={connector.id} />
                  </div>
                </div>

                <EditHsmConnectorSheet
                  connector={isEditOpen ? connector : null}
                  onClose={() => setIsEditOpen(false)}
                />

                <DeleteHsmConnectorDialog
                  connector={isDeleteOpen ? connector : null}
                  onClose={() => setIsDeleteOpen(false)}
                  onDeleted={navigateBackToList}
                />
              </div>
            ) : null
          }
        </ProjectPermissionCan>
      )}
    </div>
  );
};

export const HsmConnectorDetailsByIDPage = () => (
  <>
    <PageTitle title="HSM 连接器" />
    <link rel="icon" href="/infisical.ico" />
    <Page />
  </>
);
