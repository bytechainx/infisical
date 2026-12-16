import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import {
  ChevronLeftIcon,
  CircleAlertIcon,
  EllipsisIcon,
  LockIcon,
  TriangleAlertIcon
} from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  ConfirmationAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  PageHeader,
  PageLoader
} from "@app/components/v3";
import {
  ProjectPermissionPkiCertificateInstallationActions,
  ProjectPermissionSub,
  useOrganization,
  useProject
} from "@app/context";
import { PkiKeystoreStatus, useDeletePkiInstallation, useGetPkiInstallation } from "@app/hooks/api";
import { ProjectType } from "@app/hooks/api/projects/types";
import { usePopUp } from "@app/hooks/usePopUp";
import {
  canSetKeystorePassword,
  getEndpoint,
  useCanRescanPkiInstallations
} from "@app/pages/cert-manager/pki-discovery-utils";

import {
  RESCAN_POLL_INTERVAL_MS,
  RESCAN_POLL_TIMEOUT_MS,
  SetKeystorePasswordDialog
} from "../DiscoveryPage/components/SetKeystorePasswordDialog";
import { InstallationCertificatesSection, InstallationDetailsSection } from "./components";

const Page = () => {
  const { currentProject } = useProject();
  const canRescanInstallation = useCanRescanPkiInstallations();
  const projectId = currentProject.id;
  const { currentOrg } = useOrganization();
  const navigate = useNavigate();
  const { installationId, orgId } = useParams({
    from: "/_authenticate/_inject-org-details/_org-layout/organizations/$orgId/cert-manager/_cert-manager-layout/discovery/installations/$installationId"
  });

  const [pendingRescan, setPendingRescan] = useState<{
    previousCheckedAt?: string;
    startedAt: number;
  } | null>(null);
  const { data: installation, isLoading } = useGetPkiInstallation(
    { installationId },
    {
      refetchInterval: (current) =>
        pendingRescan &&
        current?.metadata?.lastCheckedAt === pendingRescan.previousCheckedAt &&
        Date.now() - pendingRescan.startedAt < RESCAN_POLL_TIMEOUT_MS
          ? RESCAN_POLL_INTERVAL_MS
          : false
    }
  );
  const deleteInstallation = useDeletePkiInstallation();

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "deleteInstallation",
    "setKeystorePassword"
  ] as const);

  if (isLoading) {
    return <PageLoader />;
  }

  if (!installation) {
    return null;
  }

  const handleDelete = async () => {
    try {
      await deleteInstallation.mutateAsync({
        installationId,
        projectId
      });
      handlePopUpClose("deleteInstallation");
      navigate({
        to: "/organizations/$orgId/cert-manager/discovery",
        params: { orgId },
        search: { selectedTab: "installations" }
      });
    } catch {
      // Error handled by mutation
    }
  };

  const displayName = installation.name || getEndpoint(installation);
  const isPasswordSettable = canSetKeystorePassword(installation);
  const keystoreStatus = installation.metadata?.keystoreStatus;
  const passwordActionLabel = installation.hasKeystorePassword ? "Change Password" : "Set Password";

  const openPasswordDialog = () => handlePopUpOpen("setKeystorePassword");

  return (
    <div className="mx-auto flex flex-col justify-between text-foreground-inverse">
      <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
        <PageHeader
          backLink={
            <Link
              to="/organizations/$orgId/cert-manager/discovery"
              params={{ orgId: currentOrg.id }}
              search={{ selectedTab: "installations" }}
            >
              <ChevronLeftIcon size={16} />
              安装
            </Link>
          }
          scope={ProjectType.CertificateManager}
          description="证书安装详情"
          title={displayName}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                选项
                <EllipsisIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {isPasswordSettable && (
                <DropdownMenuItem isDisabled={!canRescanInstallation} onClick={openPasswordDialog}>
                  {passwordActionLabel}
                </DropdownMenuItem>
              )}
              <ProjectPermissionCan
                I={ProjectPermissionPkiCertificateInstallationActions.Delete}
                a={ProjectPermissionSub.PkiCertificateInstallations}
              >
                {(isAllowed) => (
                  <DropdownMenuItem
                    variant="danger"
                    isDisabled={!isAllowed}
                    onClick={() => handlePopUpOpen("deleteInstallation")}
                  >
                    删除
                  </DropdownMenuItem>
                )}
              </ProjectPermissionCan>
            </DropdownMenuContent>
          </DropdownMenu>
        </PageHeader>

        {keystoreStatus === PkiKeystoreStatus.PasswordFailed && (
          <Alert variant="danger" className="mb-5">
            <CircleAlertIcon />
            <AlertTitle>已保存的密码无法打开此密钥库</AlertTitle>
            <AlertDescription>
              {installation.metadata?.lastError ||
                "更改密码后，系统将重新扫描该文件。"}
            </AlertDescription>
          </Alert>
        )}
        {keystoreStatus !== PkiKeystoreStatus.PasswordFailed &&
          installation.metadata?.lastError && (
            <Alert variant="warning" className="mb-5">
              <TriangleAlertIcon />
              <AlertTitle>上次读取此文件失败</AlertTitle>
              <AlertDescription>{installation.metadata.lastError}</AlertDescription>
            </Alert>
          )}
        <div className="flex flex-col gap-5 lg:flex-row">
          <div className="w-full lg:max-w-[24rem]">
            <InstallationDetailsSection installation={installation} />
          </div>
          <div className="flex flex-1 flex-col gap-y-5">
            <InstallationCertificatesSection
              certificates={installation.certificates || []}
              emptyState={
                keystoreStatus === PkiKeystoreStatus.Locked ||
                keystoreStatus === PkiKeystoreStatus.PasswordFailed ? (
                  <Empty className="border">
                    <EmptyMedia variant="icon">
                      <LockIcon />
                    </EmptyMedia>
                    <EmptyDescription>
                      {keystoreStatus === PkiKeystoreStatus.Locked
                        ? "需要密码才能读取此密钥库中的证书。"
                        : "保存正确的密码后，即可读取此密钥库中的证书。"}
                    </EmptyDescription>
                    <EmptyContent>
                      <Button
                        variant="project"
                        isDisabled={!canRescanInstallation}
                        onClick={openPasswordDialog}
                      >
                        {passwordActionLabel}
                      </Button>
                    </EmptyContent>
                  </Empty>
                ) : undefined
              }
            />
          </div>
        </div>
      </div>

      <SetKeystorePasswordDialog
        isOpen={popUp.setKeystorePassword.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("setKeystorePassword", isOpen)}
        onSaved={() =>
          setPendingRescan({
            previousCheckedAt: installation.metadata?.lastCheckedAt,
            startedAt: Date.now()
          })
        }
        projectId={projectId}
        installation={installation}
      />

      <ConfirmationAlertDialog
        isOpen={popUp.deleteInstallation.isOpen}
        title="确定要删除此安装吗？"
        description="此操作无法撤销。安装记录将被永久删除。"
        onOpenChange={(isOpen) => handlePopUpToggle("deleteInstallation", isOpen)}
        confirmKey="confirm"
        onConfirm={handleDelete}
      />
    </div>
  );
};

export const InstallationDetailsByIDPage = () => {
  return (
    <>
      <PageTitle title="安装详情" />
      <link rel="icon" href="/infisical.ico" />
      <Page />
    </>
  );
};
