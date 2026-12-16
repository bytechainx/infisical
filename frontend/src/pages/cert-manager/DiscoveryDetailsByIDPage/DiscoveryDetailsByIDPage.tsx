import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ChevronLeftIcon, EllipsisIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Button,
  ConfirmationAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  PageHeader,
  PageLoader
} from "@app/components/v3";
import {
  ProjectPermissionPkiDiscoveryActions,
  ProjectPermissionSub,
  useOrganization,
  useProject
} from "@app/context";
import {
  isPkiDiscoveryScanInFlight,
  pkiDiscoveryKeys,
  PkiDiscoveryType,
  pkiInstallationKeys,
  TPkiDiscovery,
  useDeletePkiDiscovery,
  useGetPkiDiscovery,
  useTriggerPkiDiscoveryScan
} from "@app/hooks/api";
import { ProjectType } from "@app/hooks/api/projects/types";
import { usePopUp } from "@app/hooks/usePopUp";

import { DiscoveryJobSheet } from "../DiscoveryPage/components/DiscoveryJobSheet";
import {
  DiscoveryDetailsSection,
  DiscoveryInstallationsSection,
  DiscoveryScanLogsSection,
  DiscoveryTargetSection
} from "./components";

const Page = () => {
  const { currentProject } = useProject();
  const projectId = currentProject.id;
  const { currentOrg } = useOrganization();
  const navigate = useNavigate();
  const { discoveryId, orgId } = useParams({
    from: "/_authenticate/_inject-org-details/_org-layout/organizations/$orgId/cert-manager/_cert-manager-layout/discovery/$discoveryId"
  });

  const queryClient = useQueryClient();
  const { data: discovery, isLoading } = useGetPkiDiscovery({ discoveryId });
  const triggerScan = useTriggerPkiDiscoveryScan();
  const deleteDiscovery = useDeletePkiDiscovery();

  const isScanRunning = isPkiDiscoveryScanInFlight(discovery?.lastScanStatus);
  const wasScanRunningRef = useRef(isScanRunning);

  // Once a scan finishes, refresh scan runs and installations so the final state is not stale
  useEffect(() => {
    if (wasScanRunningRef.current && !isScanRunning) {
      queryClient.invalidateQueries({
        queryKey: pkiDiscoveryKeys.scanHistoryByDiscovery(discoveryId)
      });
      queryClient.invalidateQueries({ queryKey: pkiInstallationKeys.list(projectId) });
    }
    wasScanRunningRef.current = isScanRunning;
  }, [isScanRunning, discoveryId, projectId, queryClient]);

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "editJob",
    "deleteJob"
  ] as const);

  if (isLoading) {
    return <PageLoader />;
  }

  if (!discovery) {
    return null;
  }

  const handleTriggerScan = async () => {
    try {
      await triggerScan.mutateAsync({ discoveryId, projectId });
    } catch {
      // Error handled by mutation
    }
  };

  const handleDelete = async () => {
    try {
      await deleteDiscovery.mutateAsync({ discoveryId });
      handlePopUpClose("deleteJob");
      navigate({
        to: "/organizations/$orgId/cert-manager/discovery",
        params: { orgId }
      });
    } catch {
      // Error handled by mutation
    }
  };

  return (
    <div className="mx-auto flex flex-col justify-between text-foreground-inverse">
      <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
        <PageHeader
          backLink={
            <Link
              to="/organizations/$orgId/cert-manager/discovery"
              params={{ orgId: currentOrg.id }}
            >
              <ChevronLeftIcon size={16} />
              作业
            </Link>
          }
          scope={ProjectType.CertificateManager}
          description="证书发现任务"
          title={
            <span className="inline-flex max-w-full items-center gap-x-3">
              <span className="truncate" title={discovery.name}>
                {discovery.name}
              </span>
              {discovery.isAutoScanEnabled && <Badge variant="info">自动扫描</Badge>}
            </span>
          }
        >
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  选项
                  <EllipsisIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <ProjectPermissionCan
                  I={ProjectPermissionPkiDiscoveryActions.Edit}
                  a={ProjectPermissionSub.PkiDiscovery}
                >
                  {(isAllowed) => (
                    <DropdownMenuItem
                      isDisabled={!isAllowed}
                      onClick={() => handlePopUpOpen("editJob", discovery)}
                    >
                      编辑
                    </DropdownMenuItem>
                  )}
                </ProjectPermissionCan>
                <ProjectPermissionCan
                  I={ProjectPermissionPkiDiscoveryActions.Delete}
                  a={ProjectPermissionSub.PkiDiscovery}
                >
                  {(isAllowed) => (
                    <DropdownMenuItem
                      variant="danger"
                      isDisabled={!isAllowed}
                      onClick={() => handlePopUpOpen("deleteJob")}
                    >
                      删除
                    </DropdownMenuItem>
                  )}
                </ProjectPermissionCan>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </PageHeader>

        <div className="flex flex-col gap-5 lg:flex-row">
          <div className="flex w-full flex-col gap-5 lg:max-w-[24rem]">
            <DiscoveryDetailsSection discovery={discovery} />
            <DiscoveryTargetSection discovery={discovery} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-y-5">
            <DiscoveryScanLogsSection
              discoveryId={discoveryId}
              onTriggerScan={handleTriggerScan}
              isTriggerDisabled={!discovery.isActive || isScanRunning}
              isTriggerPending={triggerScan.isPending}
              isScanRunning={isScanRunning}
              showRemovedInstallations={discovery.discoveryType === PkiDiscoveryType.Kubernetes}
            />
            <DiscoveryInstallationsSection
              discoveryId={discoveryId}
              projectId={projectId}
              isScanRunning={isScanRunning}
            />
          </div>
        </div>
      </div>

      <DiscoveryJobSheet
        isOpen={popUp.editJob.isOpen}
        onClose={() => handlePopUpClose("editJob")}
        projectId={projectId}
        discovery={popUp.editJob.data as TPkiDiscovery | undefined}
      />

      <ConfirmationAlertDialog
        isOpen={popUp.deleteJob.isOpen}
        title="确定要删除此发现任务吗？"
        description="此操作无法撤销。发现配置将被永久删除。"
        onOpenChange={(isOpen) => handlePopUpToggle("deleteJob", isOpen)}
        confirmKey="confirm"
        onConfirm={handleDelete}
      />
    </div>
  );
};

export const DiscoveryDetailsByIDPage = () => {
  return (
    <>
      <PageTitle title="发现任务详情" />
      <link rel="icon" href="/infisical.ico" />
      <Page />
    </>
  );
};
