import { useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { AxiosError } from "axios";
import {
  CheckIcon,
  ChevronLeftIcon,
  CopyIcon,
  MoreHorizontalIcon,
  PencilIcon,
  Trash2Icon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import {
  AccessRestrictedDialog,
  Button,
  ConfirmationAlertDialog,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  PageHeader,
  PageLoader,
  ResourceIcon,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { usePopUp, useToggle } from "@app/hooks";
import {
  PkiApplicationResourceActions,
  PkiApplicationResourceSub,
  useDeletePkiApplication,
  useGetPkiApplicationByName,
  useGetPkiApplicationPermissions,
  useListPkiApplicationMembers,
  useListPkiApplicationProfiles
} from "@app/hooks/api/pkiApplications";
import { ProjectType } from "@app/hooks/api/projects/types";

import { PkiApplicationModal } from "../ApplicationsPage/components/PkiApplicationModal";
import { PkiDocsUrls } from "../pki-docs-urls";
import { ApplicationTab } from "./application-tabs";
import { ApplicationCertificatesTab } from "./components/ApplicationCertificatesTab";
import { ApplicationMembersTab } from "./components/ApplicationMembersTab";
import { ApplicationRequestsTab } from "./components/ApplicationRequestsTab";
import { ApplicationSettingsTab } from "./components/ApplicationSettingsTab";
import { ApplicationSyncsTab } from "./components/ApplicationSyncsTab";

export const ApplicationDetailsByIDPage = () => {
  const params = useParams({ strict: false }) as {
    applicationName?: string;
    orgId?: string;
  };
  const { applicationName, orgId } = params;
  const { currentProject } = useProject();
  const projectId = currentProject.id;
  const search = useSearch({ strict: false }) as { selectedTab?: string; search?: string };
  const navigate = useNavigate();

  const {
    data: application,
    isPending,
    isError: isAppError,
    error: appError
  } = useGetPkiApplicationByName(applicationName ?? "");
  const { data: profiles = [] } = useListPkiApplicationProfiles(application?.id ?? "");
  const { data: members = [] } = useListPkiApplicationMembers(application?.id ?? "");
  const {
    data: permissionData,
    isPending: isPermissionsPending,
    isError: isPermissionsError,
    error: permissionsError
  } = useGetPkiApplicationPermissions(application?.id ?? "");
  const deleteApp = useDeletePkiApplication();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isIdCopied, setIsIdCopied] = useToggle(false);
  const {
    popUp: editPopUp,
    handlePopUpOpen: handleEditPopUpOpen,
    handlePopUpToggle: handleEditPopUpToggle
  } = usePopUp(["application"] as const);

  const ability = permissionData?.permission;
  const canViewCertificates = ability?.can(
    PkiApplicationResourceActions.Read,
    PkiApplicationResourceSub.Certificates
  );
  const canViewSyncs = ability?.can(
    PkiApplicationResourceActions.Read,
    PkiApplicationResourceSub.PkiSyncs
  );
  const canViewRequests = canViewCertificates;
  const canEditApplication = Boolean(
    ability?.can(PkiApplicationResourceActions.Edit, PkiApplicationResourceSub.Application)
  );
  const canDeleteApplication = Boolean(
    ability?.can(PkiApplicationResourceActions.Delete, PkiApplicationResourceSub.Application)
  );
  const selectedTab = search.selectedTab || "certificates";

  const handleCopyId = async () => {
    if (!application) return;
    if (!(await copyToClipboardOrNotify(application.id))) return;
    setIsIdCopied.on();
    createNotification({ type: "info", text: "已将应用 ID 复制到剪贴板" });
    setTimeout(() => setIsIdCopied.off(), 2000);
  };

  const handleDelete = async () => {
    if (!application) return;
    try {
      await deleteApp.mutateAsync({ applicationId: application.id });
      createNotification({ type: "success", text: `已删除 ${application.name}` });
      setIsDeleteOpen(false);
      navigate({
        to: "/organizations/$orgId/cert-manager/applications",
        params: { orgId: orgId ?? "" }
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Failed to delete application.";
      createNotification({ type: "error", text: detail });
    }
  };

  if (isPending) {
    return (
      <>
        <PageTitle title="应用" />
        <PageLoader />
      </>
    );
  }

  const isAccessForbidden =
    (isAppError && appError instanceof AxiosError && appError.response?.status === 403) ||
    (isPermissionsError &&
      permissionsError instanceof AxiosError &&
      permissionsError.response?.status === 403);

  if (isAccessForbidden) {
    return (
      <>
        <PageTitle title="应用" />
        <AccessRestrictedDialog
          missing={[
            { action: "Access", subject: applicationName ?? "Application", labelled: true }
          ]}
        />
      </>
    );
  }

  if (!application) {
    return (
      <>
        <PageTitle title="应用" />
        <div className="p-12 text-muted">未找到应用。</div>
      </>
    );
  }

  if (isPermissionsPending) {
    return (
      <>
        <PageTitle title="应用" />
        <PageLoader />
      </>
    );
  }

  if (permissionData?.memberships.length === 0) {
    return (
      <Navigate
        to="/organizations/$orgId/cert-manager/applications"
        params={{ orgId: orgId ?? "" }}
        search={{ search: application.name }}
        replace
      />
    );
  }

  return (
    <>
      <PageTitle title={application.name || "应用"} />
      <div className="h-full bg-page">
        <div className="mx-auto flex flex-col text-foreground-inverse">
          <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
            <PageHeader
              backLink={
                <Link
                  to="/organizations/$orgId/cert-manager/applications"
                  params={{ orgId: orgId ?? "" }}
                >
                  <ChevronLeftIcon size={16} />
                  返回应用
                </Link>
              }
              scope={ProjectType.CertificateManager}
              icon={ResourceIcon}
              title={
                <span className="inline-flex items-center gap-x-2 align-middle">
                  {application.name}
                  <DocumentationLinkBadge href={PkiDocsUrls.applications.overview} />
                </span>
              }
              description={
                application.description ? (
                  <span className="break-all">{application.description}</span>
                ) : undefined
              }
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline">
                    <MoreHorizontalIcon />
                    选项
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={2}>
                  <DropdownMenuItem onClick={handleCopyId}>
                    {isIdCopied ? <CheckIcon /> : <CopyIcon />}
                    复制 ID
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    isDisabled={!canEditApplication}
                    onClick={() => handleEditPopUpOpen("application", application)}
                  >
                    <PencilIcon />
                    编辑应用
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="danger"
                    isDisabled={!canDeleteApplication}
                    onClick={() => setIsDeleteOpen(true)}
                  >
                    <Trash2Icon />
                    删除应用
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </PageHeader>

            <Tabs
              value={selectedTab}
              onValueChange={(v) =>
                navigate({
                  to: "/organizations/$orgId/cert-manager/applications/$applicationName",
                  params: {
                    orgId: orgId ?? "",
                    applicationName: application.name
                  },
                  search: {
                    selectedTab: v as ApplicationTab
                  }
                })
              }
            >
              <TabsList variant="project" aria-label="应用区块">
                {canViewCertificates && (
                  <TabsTrigger value="certificates">证书清单</TabsTrigger>
                )}
                {canViewRequests && (
                  <TabsTrigger value="requests">证书请求</TabsTrigger>
                )}
                {canViewSyncs && <TabsTrigger value="syncs">证书同步</TabsTrigger>}
                <TabsTrigger value="members">成员</TabsTrigger>
                <TabsTrigger value="settings">设置</TabsTrigger>
              </TabsList>
              {canViewCertificates && (
                <TabsContent className="pt-2" value="certificates">
                  <ApplicationCertificatesTab
                    applicationId={application.id}
                    applicationName={application.name}
                    initialSearch={search.search}
                  />
                </TabsContent>
              )}
              {canViewRequests && (
                <TabsContent className="pt-2" value="requests">
                  <ApplicationRequestsTab
                    applicationId={application.id}
                    applicationName={application.name}
                  />
                </TabsContent>
              )}
              {canViewSyncs && (
                <TabsContent className="pt-2" value="syncs">
                  <ApplicationSyncsTab
                    applicationId={application.id}
                    applicationName={application.name}
                    projectId={projectId}
                  />
                </TabsContent>
              )}
              <TabsContent className="pt-2" value="members">
                <ApplicationMembersTab members={members} applicationId={application.id} />
              </TabsContent>
              <TabsContent className="pt-2" value="settings">
                <ApplicationSettingsTab application={application} profiles={profiles} />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      <ConfirmationAlertDialog
        isOpen={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title={`删除 ${application.name}？`}
        description="此操作将解除关联所有配置文件及应用级同步/告警，并撤销仅限应用的成员身份。已签发的证书将保留在证书管理中，但会失去其应用标签。仅针对此应用的证书管理告警将被删除。"
        confirmKey={application.name}
        confirmLabel="Delete Application"
        onConfirm={handleDelete}
      />

      <PkiApplicationModal popUp={editPopUp} handlePopUpToggle={handleEditPopUpToggle} />
    </>
  );
};
